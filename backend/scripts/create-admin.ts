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
  normalizeUsername,
} from '../src/users/domain/user.js';
import { TypeOrmUserRepository } from '../src/users/repository/typeorm-user.repository.js';
import { UserEntity } from '../src/users/repository/user.entity.js';

const USERNAME_PATTERN = /^[a-zA-Z0-9._-]+$/;

function requireEnv(env: NodeJS.ProcessEnv, key: string): string {
  const value = env[key];
  if (value === undefined || value.trim() === '') {
    throw new Error(`${key} must be set.`);
  }
  return value;
}

function readAdminInput(env: NodeJS.ProcessEnv): {
  username: string;
  email: string;
  password: string;
} {
  const username = normalizeUsername(requireEnv(env, 'ADMIN_USERNAME'));
  const email = normalizeEmail(requireEnv(env, 'ADMIN_EMAIL'));
  const password = requireEnv(env, 'ADMIN_PASSWORD');

  if (
    username.length < 3 ||
    username.length > 50 ||
    !USERNAME_PATTERN.test(username)
  ) {
    throw new Error(
      'ADMIN_USERNAME must be 3-50 characters and contain only letters, numbers, dots, underscores, or hyphens.',
    );
  }
  if (!isEmail(email) || email.length > 254) {
    throw new Error(
      'ADMIN_EMAIL must be a valid email address (at most 254 characters).',
    );
  }
  if (!isPassword(password)) {
    throw new Error(PASSWORD_POLICY_MESSAGE);
  }

  return { username, email, password };
}

async function main(): Promise<void> {
  try {
    process.loadEnvFile();
  } catch {
    // .env is optional when the required environment variables are already set.
  }

  const { username, email, password } = readAdminInput(process.env);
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

    if (await users.findActiveByUsername(username)) {
      throw new Error(
        `An active user with username "${username}" already exists.`,
      );
    }
    if (await users.findActiveByEmail(email)) {
      throw new Error(`An active user with email "${email}" already exists.`);
    }

    const passwordHash = await bcrypt.hash(password, config.auth.bcryptRounds);
    const admin = createUser({
      username,
      email,
      passwordHash,
      role: Role.Admin,
      mustChangePassword: true,
    });

    await users.save(admin);
    console.log(`Created admin user "${admin.username}" (${admin.id}).`);
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
