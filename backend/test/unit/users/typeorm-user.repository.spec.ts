import { IsNull, QueryFailedError, type Repository } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { Role } from '../../../src/users/domain/role.js';
import {
  DuplicateEmailError,
  DuplicateUsernameError,
} from '../../../src/users/domain/user-errors.js';
import type { User } from '../../../src/users/domain/user.js';
import { UserEntity } from '../../../src/users/repository/user.entity.js';
import { TypeOrmUserRepository } from '../../../src/users/repository/typeorm-user.repository.js';

const USER: User = {
  id: '3f0f4c2a-7b1d-4f3e-9a8b-1c2d3e4f5a6b',
  username: 'alice',
  email: 'alice@example.com',
  passwordHash: '$2b$12$hash',
  role: Role.User,
  mustChangePassword: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  deletedAt: null,
};

function createRow(overrides: Partial<UserEntity> = {}): UserEntity {
  const row = new UserEntity();
  row.id = USER.id;
  row.username = USER.username;
  row.email = USER.email;
  row.passwordHash = USER.passwordHash;
  row.role = USER.role;
  row.mustChangePassword = USER.mustChangePassword;
  row.createdAt = new Date(USER.createdAt);
  row.updatedAt = new Date(USER.updatedAt);
  row.deletedAt = null;
  return Object.assign(row, overrides);
}

function setup() {
  const fake = {
    findOne: vi.fn(),
    count: vi.fn(),
    save: vi.fn(),
  };
  const repository = new TypeOrmUserRepository(
    fake as unknown as Repository<UserEntity>,
  );
  return { fake, repository };
}

describe('TypeOrmUserRepository mapping', () => {
  it('maps a stored active user to the domain type', async () => {
    const { fake, repository } = setup();
    fake.findOne.mockResolvedValue(
      createRow({ role: Role.Admin, mustChangePassword: true }),
    );

    await expect(repository.findActiveById(USER.id)).resolves.toEqual({
      ...USER,
      role: Role.Admin,
      mustChangePassword: true,
    });

    expect(fake.findOne).toHaveBeenCalledWith({
      where: { id: USER.id, deletedAt: IsNull() },
    });
  });

  it('returns null when no active user is found', async () => {
    const { fake, repository } = setup();
    fake.findOne.mockResolvedValue(null);

    await expect(repository.findActiveById(USER.id)).resolves.toBeNull();
  });

  it('normalizes username and email lookups case-insensitively', async () => {
    const { fake, repository } = setup();
    fake.findOne.mockResolvedValue(createRow());

    await expect(repository.findActiveByUsername('  Alice ')).resolves.toEqual(
      USER,
    );
    const usernameWhere = fake.findOne.mock.calls[0]?.[0]?.where as {
      username: { type: string; getSql: (alias: string) => string; objectLiteralParameters?: unknown };
      deletedAt: unknown;
    };
    expect(usernameWhere.deletedAt).toEqual(IsNull());
    expect(usernameWhere.username.type).toBe('raw');
    expect(usernameWhere.username.getSql('user.username')).toBe(
      'lower(user.username) = :username',
    );
    expect(usernameWhere.username.objectLiteralParameters).toEqual({
      username: 'alice',
    });

    await expect(
      repository.findActiveByEmail('  ALICE@Example.COM '),
    ).resolves.toEqual(USER);
    const emailWhere = fake.findOne.mock.calls[1]?.[0]?.where as {
      email: { type: string; getSql: (alias: string) => string; objectLiteralParameters?: unknown };
      deletedAt: unknown;
    };
    expect(emailWhere.deletedAt).toEqual(IsNull());
    expect(emailWhere.email.type).toBe('raw');
    expect(emailWhere.email.getSql('user.email')).toBe(
      'lower(user.email) = :email',
    );
    expect(emailWhere.email.objectLiteralParameters).toEqual({
      email: 'alice@example.com',
    });
  });

  it('maps deletedAt when present', async () => {
    const { fake, repository } = setup();
    fake.findOne.mockResolvedValue(
      createRow({ deletedAt: new Date('2026-01-04T00:00:00.000Z') }),
    );

    await expect(repository.findActiveById(USER.id)).resolves.toMatchObject({
      deletedAt: '2026-01-04T00:00:00.000Z',
    });
  });

  it('counts active admins only', async () => {
    const { fake, repository } = setup();
    fake.count.mockResolvedValue(3);

    await expect(repository.countActiveAdmins()).resolves.toBe(3);
    expect(fake.count).toHaveBeenCalledWith({
      where: { role: Role.Admin, deletedAt: IsNull() },
    });
  });

  it('maps the domain user to an entity when saving', async () => {
    const { fake, repository } = setup();
    const deletedAt = '2026-01-04T00:00:00.000Z';
    const user: User = {
      ...USER,
      role: Role.Admin,
      mustChangePassword: true,
      deletedAt,
    };

    await repository.save(user);

    expect(fake.save).toHaveBeenCalledTimes(1);
    const saved = fake.save.mock.calls[0]?.[0] as UserEntity;
    expect(saved).toBeInstanceOf(UserEntity);
    expect(saved).toEqual({
      ...user,
      createdAt: new Date(user.createdAt),
      updatedAt: new Date(user.updatedAt),
      deletedAt: new Date(deletedAt),
    });
  });

  it('translates active username uniqueness violations', async () => {
    const { fake, repository } = setup();
    fake.save.mockRejectedValue(
      new QueryFailedError(
        'INSERT',
        [],
        Object.assign(new Error('duplicate'), {
          code: '23505',
          constraint: 'UX_users_username_active',
        }),
      ),
    );

    await expect(repository.save(USER)).rejects.toBeInstanceOf(
      DuplicateUsernameError,
    );
  });

  it('translates active email uniqueness violations', async () => {
    const { fake, repository } = setup();
    fake.save.mockRejectedValue(
      new QueryFailedError(
        'INSERT',
        [],
        Object.assign(new Error('duplicate'), {
          code: '23505',
          constraint: 'UX_users_email_active',
        }),
      ),
    );

    await expect(repository.save(USER)).rejects.toBeInstanceOf(
      DuplicateEmailError,
    );
  });

  it('rethrows unrelated save errors unchanged', async () => {
    const { fake, repository } = setup();
    const error = new Error('connection lost');
    fake.save.mockRejectedValue(error);

    await expect(repository.save(USER)).rejects.toBe(error);
  });
});
