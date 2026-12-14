import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createDataSourceOptions } from '../../src/database/data-source.js';
import { Role } from '../../src/users/domain/role.js';
import {
  DuplicateEmailError,
  DuplicateUsernameError,
} from '../../src/users/domain/user-errors.js';
import {
  createUser,
  type CreateUserInput,
  type User,
} from '../../src/users/domain/user.js';
import { UserEntity } from '../../src/users/repository/user.entity.js';
import { TypeOrmUserRepository } from '../../src/users/repository/typeorm-user.repository.js';
import { startTestDatabase } from './support/test-database.js';

describe('TypeOrmUserRepository', () => {
  let container: StartedPostgreSqlContainer;
  let dataSource: DataSource;
  let repository: TypeOrmUserRepository;

  beforeAll(async () => {
    container = await startTestDatabase();
    dataSource = new DataSource(
      createDataSourceOptions(container.getConnectionUri()),
    );
    await dataSource.initialize();
    await dataSource.runMigrations();
    repository = new TypeOrmUserRepository(
      dataSource.getRepository(UserEntity),
    );
  });

  afterAll(async () => {
    await dataSource.destroy();
    await container.stop();
  });

  beforeEach(async () => {
    await dataSource.query('TRUNCATE users CASCADE');
  });

  function buildUser(overrides: Partial<CreateUserInput> = {}): User {
    return createUser({
      username: 'alice',
      email: 'alice@example.com',
      passwordHash: '$2b$12$hash',
      role: Role.User,
      ...overrides,
    });
  }

  it('persists and reads an active user', async () => {
    const user = buildUser({
      username: ' Alice ',
      email: ' Alice@Example.COM ',
    });

    await repository.save(user);

    await expect(repository.findActiveById(user.id)).resolves.toEqual(user);
    await expect(repository.findActiveByUsername(' ALICE ')).resolves.toEqual(
      user,
    );
    await expect(
      repository.findActiveByEmail(' ALICE@EXAMPLE.COM '),
    ).resolves.toEqual(user);
  });

  it('returns null for a missing active user', async () => {
    await expect(repository.findActiveById(randomUUID())).resolves.toBeNull();
    await expect(repository.findActiveByUsername('nobody')).resolves.toBeNull();
    await expect(
      repository.findActiveByEmail('nobody@example.com'),
    ).resolves.toBeNull();
  });

  it('updates an existing user when saving again', async () => {
    const user = buildUser();
    await repository.save(user);

    const updated: User = {
      ...user,
      mustChangePassword: true,
      updatedAt: '2026-01-03T00:00:00.000Z',
    };
    await repository.save(updated);

    await expect(repository.findActiveById(user.id)).resolves.toEqual(updated);
  });

  it('excludes soft-deleted users from active lookups', async () => {
    const user = buildUser();
    await repository.save(user);

    const deleted: User = {
      ...user,
      deletedAt: '2026-01-04T00:00:00.000Z',
      updatedAt: '2026-01-04T00:00:00.000Z',
    };
    await repository.save(deleted);

    await expect(repository.findActiveById(user.id)).resolves.toBeNull();
    await expect(
      repository.findActiveByUsername(user.username),
    ).resolves.toBeNull();
    await expect(repository.findActiveByEmail(user.email)).resolves.toBeNull();

    const rows = await dataSource.query<{ count: number }[]>(
      'SELECT count(*)::int AS count FROM users WHERE id = $1',
      [user.id],
    );
    expect(rows[0].count).toBe(1);
  });

  it('counts only active admins', async () => {
    await repository.save(
      buildUser({
        username: 'admin1',
        email: 'admin1@example.com',
        role: Role.Admin,
      }),
    );
    await repository.save(
      buildUser({
        username: 'admin2',
        email: 'admin2@example.com',
        role: Role.Admin,
        mustChangePassword: true,
      }),
    );
    const deletedAdmin = buildUser({
      username: 'admin3',
      email: 'admin3@example.com',
      role: Role.Admin,
    });
    await repository.save({
      ...deletedAdmin,
      deletedAt: '2026-01-04T00:00:00.000Z',
    });
    await repository.save(
      buildUser({
        username: 'user1',
        email: 'user1@example.com',
        role: Role.User,
      }),
    );

    await expect(repository.countActiveAdmins()).resolves.toBe(2);
  });

  it('translates active-only uniqueness violations and allows reuse after soft delete', async () => {
    const first = buildUser({
      username: 'alice',
      email: 'alice@example.com',
    });
    await repository.save(first);

    const duplicateUsername = buildUser({
      username: 'alice',
      email: 'other@example.com',
    });
    await expect(repository.save(duplicateUsername)).rejects.toBeInstanceOf(
      DuplicateUsernameError,
    );

    const duplicateEmail = buildUser({
      username: 'other',
      email: 'alice@example.com',
    });
    await expect(repository.save(duplicateEmail)).rejects.toBeInstanceOf(
      DuplicateEmailError,
    );

    const replacement = buildUser({
      username: 'alice',
      email: 'alice@example.com',
    });
    await repository.save({
      ...first,
      deletedAt: '2026-01-04T00:00:00.000Z',
    });
    await expect(repository.save(replacement)).resolves.toBeUndefined();

    await expect(
      repository.findActiveByUsername('alice'),
    ).resolves.toMatchObject({ id: replacement.id });
  });
});
