import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { LocalAuthProvider } from '../../../src/auth/provider/local-auth.provider.js';
import { PasswordHasher } from '../../../src/shared/password/password-hasher.js';
import { Role } from '../../../src/users/domain/role.js';
import {
  createUser,
  normalizeEmail,
  normalizeUsername,
  type User,
} from '../../../src/users/domain/user.js';
import { UserRepository } from '../../../src/users/repository/user.repository.js';

class FakePasswordHasher extends PasswordHasher {
  hashCalls = 0;
  verifyCalls = 0;

  async hash(plaintext: string): Promise<string> {
    this.hashCalls += 1;
    return this.digest(plaintext);
  }

  async verify(plaintext: string, hash: string): Promise<boolean> {
    this.verifyCalls += 1;
    return hash === this.digest(plaintext);
  }

  private digest(plaintext: string): string {
    return `fake$${createHash('sha256').update(plaintext).digest('hex')}`;
  }
}

class InMemoryUserRepository extends UserRepository {
  constructor(private readonly users: User[]) {
    super();
  }

  async findActiveById(id: string): Promise<User | null> {
    return this.users.find((u) => u.id === id && u.deletedAt === null) ?? null;
  }

  async findActiveByUsername(username: string): Promise<User | null> {
    const normalized = normalizeUsername(username);
    return (
      this.users.find(
        (u) => u.username === normalized && u.deletedAt === null,
      ) ?? null
    );
  }

  async findActiveByEmail(email: string): Promise<User | null> {
    const normalized = normalizeEmail(email);
    return (
      this.users.find((u) => u.email === normalized && u.deletedAt === null) ??
      null
    );
  }

  async countActiveAdmins(): Promise<number> {
    return this.users.filter(
      (u) => u.role === Role.Admin && u.deletedAt === null,
    ).length;
  }

  async save(): Promise<void> {}
}

interface SetupOptions {
  password?: string;
  role?: Role;
  mustChangePassword?: boolean;
  deleted?: boolean;
  omitUser?: boolean;
}

async function setup(options: SetupOptions = {}) {
  const hasher = new FakePasswordHasher();
  const password = options.password ?? 'CorrectHorseBatteryStaple';
  const users: User[] = [];

  if (!options.omitUser) {
    const user = createUser({
      username: 'Alice',
      email: 'alice@example.com',
      passwordHash: await hasher.hash(password),
      role: options.role ?? Role.User,
      mustChangePassword: options.mustChangePassword ?? false,
    });
    if (options.deleted) {
      user.deletedAt = '2026-01-04T00:00:00.000Z';
    }
    users.push(user);
  }

  const provider = new LocalAuthProvider(
    new InMemoryUserRepository(users),
    hasher,
  );
  return { provider, hasher, password, users };
}

describe('LocalAuthProvider', () => {
  it('authenticates valid credentials and returns the profile without the hash', async () => {
    const { provider, password, users } = await setup();
    const user = users[0];

    const result = await provider.authenticate({
      username: '  ALICE ',
      password,
    });

    expect(result).toEqual({
      id: user.id,
      username: 'alice',
      email: 'alice@example.com',
      role: Role.User,
      mustChangePassword: false,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    });
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('passes through role and mustChangePassword', async () => {
    const { provider, password } = await setup({
      role: Role.Admin,
      mustChangePassword: true,
    });

    const result = await provider.authenticate({ username: 'alice', password });

    expect(result).toMatchObject({
      role: Role.Admin,
      mustChangePassword: true,
    });
  });

  it('rejects a wrong password', async () => {
    const { provider } = await setup();

    await expect(
      provider.authenticate({
        username: 'alice',
        password: 'WrongPassword123',
      }),
    ).resolves.toBeNull();
  });

  it('rejects unknown and soft-deleted users using a cached dummy hash', async () => {
    const unknown = await setup({ omitUser: true });
    await expect(
      unknown.provider.authenticate({ username: 'nobody', password: 'pw' }),
    ).resolves.toBeNull();
    await expect(
      unknown.provider.authenticate({ username: 'nobody', password: 'pw' }),
    ).resolves.toBeNull();
    expect(unknown.hasher.hashCalls).toBe(1);
    expect(unknown.hasher.verifyCalls).toBe(2);

    const deleted = await setup({ deleted: true });

    await expect(
      deleted.provider.authenticate({
        username: 'alice',
        password: deleted.password,
      }),
    ).resolves.toBeNull();
  });

  it('shares one in-flight dummy hash across concurrent unknown-user logins', async () => {
    const { provider, hasher } = await setup({ omitUser: true });

    await Promise.all([
      provider.authenticate({ username: 'nobody', password: 'pw' }),
      provider.authenticate({ username: 'ghost', password: 'pw' }),
    ]);

    expect(hasher.hashCalls).toBe(1);
    expect(hasher.verifyCalls).toBe(2);
  });
});
