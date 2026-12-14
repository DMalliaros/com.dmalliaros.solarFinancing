import 'reflect-metadata';
import bcrypt from 'bcrypt';
import { isEmail } from 'class-validator';
import { DataSource } from 'typeorm';
import { loadConfiguration } from '../src/config/configuration.js';
import { createDataSourceOptions } from '../src/database/data-source.js';
import {
  isPassword,
  PASSWORD_POLICY_MESSAGE,
} from '../src/users/domain/password-policy.js';
import { Role } from '../src/users/domain/role.js';
import {
  createUser,
  normalizeEmail,
  normalizeFullName,
} from '../src/users/domain/user.js';
import { TypeOrmUserRepository } from '../src/users/repository/typeorm-user.repository.js';
import { UserEntity } from '../src/users/repository/user.entity.js';

function requireEnv(env: NodeJS.ProcessEnv, key: string): string {
  const value = env[key];
  if (value === undefined || value.trim() === '') {
    throw new Error(`${key} must be set.`);
  }
  return value;
}

function readAdminInput(env: NodeJS.ProcessEnv): {
  fullName: string;
  email: string;
  password: string;
} {
  const fullName = normalizeFullName(requireEnv(env, 'ADMIN_FULL_NAME'));
  const email = normalizeEmail(requireEnv(env, 'ADMIN_EMAIL'));
  const password = requireEnv(env, 'ADMIN_PASSWORD');

  if (fullName.length < 1 || fullName.length > 100) {
    throw new Error('ADMIN_FULL_NAME must be 1-100 characters.');
  }
  if (!isEmail(email) || email.length > 254) {
    throw new Error(
      'ADMIN_EMAIL must be a valid email address (at most 254 characters).',
    );
  }
  if (!isPassword(password)) {
    throw new Error(PASSWORD_POLICY_MESSAGE);
  }

  return { fullName, email, password };
}

async function main(): Promise<void> {
  try {
    process.loadEnvFile();
  } catch {
    // .env is optional when the required environment variables are already set.
  }

  const { fullName, email, password } = readAdminInput(process.env);
  const config = loadConfiguration(process.env);
  const dataSource = new DataSource(
    createDataSourceOptions(config.database.url),
  );
  await dataSource.initialize();

  try {
    const users = new TypeOrmUserRepository(
      dataSource.getRepository(UserEntity),
    );

    if ((await users.countActiveAdmins()) > 0) {
      console.log('An active admin already exists; no changes were made.');
      return;
    }

    if (await users.findActiveByEmail(email)) {
      throw new Error(`An active user with email "${email}" already exists.`);
    }

    const passwordHash = await bcrypt.hash(password, config.auth.bcryptRounds);
    const admin = createUser({
      fullName,
      email,
      passwordHash,
      role: Role.Admin,
      mustChangePassword: true,
    });

    await users.save(admin);
    console.log(
      `Created admin user "${admin.fullName}" <${admin.email}> (${admin.id}).`,
    );
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
