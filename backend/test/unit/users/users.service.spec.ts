import { createHash } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { PasswordHasher } from '../../../src/shared/password/password-hasher.js';
import { Role } from '../../../src/users/domain/role.js';
import {
  DuplicateEmailError,
  DuplicateUsernameError,
} from '../../../src/users/domain/user-errors.js';
import {
  normalizeEmail,
  normalizeUsername,
  type User,
} from '../../../src/users/domain/user.js';
import { UserRepository } from '../../../src/users/repository/user.repository.js';
import { UsersServiceImpl } from '../../../src/users/service/users.service.impl.js';

class InMemoryUserRepository extends UserRepository {
  readonly users: User[] = [];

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

  async save(user: User): Promise<void> {
    const index = this.users.findIndex((u) => u.id === user.id);
    if (index >= 0) {
      this.users[index] = { ...user };
    } else {
      this.users.push({ ...user });
    }
  }
}

class FailingSaveUserRepository extends InMemoryUserRepository {
  constructor(private readonly error: Error) {
    super();
  }

  override async save(): Promise<void> {
    throw this.error;
  }
}

class FakePasswordHasher extends PasswordHasher {
  async hash(plaintext: string): Promise<string> {
    return `fake$${createHash('sha256').update(plaintext).digest('hex')}`;
  }

  async verify(plaintext: string, hash: string): Promise<boolean> {
    return hash === (await this.hash(plaintext));
  }
}

const NEW_USER = {
  username: '  Alice ',
  email: ' Alice@Example.COM ',
  password: 'CorrectHorseBatteryStaple',
  role: Role.User,
};

function setup() {
  const repository = new InMemoryUserRepository();
  const hasher = new FakePasswordHasher();
  const service = new UsersServiceImpl(repository, hasher);
  return { repository, hasher, service };
}

describe('UsersServiceImpl', () => {
  describe('create', () => {
    it('normalizes identity, hashes the password, and saves the user', async () => {
      const { repository, hasher, service } = setup();

      const user = await service.create(NEW_USER);

      expect(user.username).toBe('alice');
      expect(user.email).toBe('alice@example.com');
      expect(user.role).toBe(Role.User);
      expect(user.mustChangePassword).toBe(false);
      expect(user.passwordHash).not.toBe(NEW_USER.password);
      expect(user.passwordHash).toMatch(/^fake\$[0-9a-f]{64}$/);
      await expect(
        hasher.verify(NEW_USER.password, user.passwordHash),
      ).resolves.toBe(true);
      await expect(repository.findActiveById(user.id)).resolves.toEqual(user);
    });

    it('honours the internal mustChangePassword option', async () => {
      const { service } = setup();

      const user = await service.create({
        ...NEW_USER,
        mustChangePassword: true,
      });

      expect(user.mustChangePassword).toBe(true);
    });

    it('rejects passwords that violate the policy', async () => {
      const { service } = setup();

      await expect(
        service.create({ ...NEW_USER, password: 'short' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        service.create({ ...NEW_USER, password: 'a'.repeat(73) }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects duplicate active usernames and emails', async () => {
      const { service } = setup();
      await service.create(NEW_USER);

      await expect(
        service.create({ ...NEW_USER, email: 'other@example.com' }),
      ).rejects.toThrow('Username already exists');
      await expect(
        service.create({ ...NEW_USER, username: 'bob' }),
      ).rejects.toThrow('Email already exists');
    });

    it('maps race-condition uniqueness failures to conflicts', async () => {
      const usernameService = new UsersServiceImpl(
        new FailingSaveUserRepository(new DuplicateUsernameError()),
        new FakePasswordHasher(),
      );
      await expect(usernameService.create(NEW_USER)).rejects.toBeInstanceOf(
        ConflictException,
      );

      const emailService = new UsersServiceImpl(
        new FailingSaveUserRepository(new DuplicateEmailError()),
        new FakePasswordHasher(),
      );
      await expect(emailService.create(NEW_USER)).rejects.toThrow(
        'Email already exists',
      );
    });

    it('rethrows unrelated save failures', async () => {
      const error = new Error('connection lost');
      const service = new UsersServiceImpl(
        new FailingSaveUserRepository(error),
        new FakePasswordHasher(),
      );

      await expect(service.create(NEW_USER)).rejects.toBe(error);
    });
  });

  describe('getActive', () => {
    it('returns an active user and rejects a missing one', async () => {
      const { service } = setup();
      const user = await service.create(NEW_USER);

      await expect(service.getActive(user.id)).resolves.toEqual(user);
      await expect(service.getActive('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('soft-deletes another user', async () => {
      const { repository, service } = setup();
      const admin = await service.create({
        ...NEW_USER,
        username: 'admin',
        email: 'admin@example.com',
        role: Role.Admin,
      });
      const target = await service.create({
        ...NEW_USER,
        username: 'bob',
        email: 'bob@example.com',
      });

      await service.remove(target.id, admin.id);

      await expect(repository.findActiveById(target.id)).resolves.toBeNull();
      const stored = repository.users.find((u) => u.id === target.id);
      expect(stored?.deletedAt).toEqual(expect.any(String));
      expect(stored?.updatedAt).toBe(stored?.deletedAt);
    });

    it('refuses self-removal', async () => {
      const { service } = setup();
      const admin = await service.create({
        ...NEW_USER,
        username: 'admin',
        email: 'admin@example.com',
        role: Role.Admin,
      });

      await expect(service.remove(admin.id, admin.id)).rejects.toThrow(
        'You cannot remove your own account',
      );
    });

    it('refuses self-removal when the id differs only in case', async () => {
      const { service } = setup();
      const admin = await service.create({
        ...NEW_USER,
        username: 'admin',
        email: 'admin@example.com',
        role: Role.Admin,
      });

      await expect(
        service.remove(admin.id.toUpperCase(), admin.id),
      ).rejects.toThrow('You cannot remove your own account');
    });

    it('refuses to remove the last active admin', async () => {
      const { service } = setup();
      const admin = await service.create({
        ...NEW_USER,
        username: 'admin',
        email: 'admin@example.com',
        role: Role.Admin,
      });

      await expect(service.remove(admin.id, 'another-actor')).rejects.toThrow(
        'Cannot remove the last active admin',
      );
    });

    it('allows removing an admin when another active admin remains', async () => {
      const { repository, service } = setup();
      const admin1 = await service.create({
        ...NEW_USER,
        username: 'admin1',
        email: 'admin1@example.com',
        role: Role.Admin,
      });
      const admin2 = await service.create({
        ...NEW_USER,
        username: 'admin2',
        email: 'admin2@example.com',
        role: Role.Admin,
      });

      await service.remove(admin1.id, admin2.id);

      await expect(repository.findActiveById(admin1.id)).resolves.toBeNull();
    });

    it('rejects a missing target', async () => {
      const { service } = setup();

      await expect(service.remove('missing', 'actor')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('resetPassword', () => {
    it('replaces the password with a temporary one and forces a change', async () => {
      const { repository, hasher, service } = setup();
      const user = await service.create(NEW_USER);

      const result = await service.resetPassword(user.id);

      expect(result.temporaryPassword).toHaveLength(24);
      expect(result.user.mustChangePassword).toBe(true);
      expect(result.user.passwordHash).not.toBe(user.passwordHash);
      expect(result.user.updatedAt >= user.updatedAt).toBe(true);

      const stored = await repository.findActiveById(user.id);
      expect(stored?.mustChangePassword).toBe(true);
      await expect(
        hasher.verify(result.temporaryPassword, stored!.passwordHash),
      ).resolves.toBe(true);
      await expect(
        hasher.verify(NEW_USER.password, stored!.passwordHash),
      ).resolves.toBe(false);
    });

    it('rejects a missing target', async () => {
      const { service } = setup();

      await expect(service.resetPassword('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('changePassword', () => {
    it('verifies the current password, stores the new one, and clears the flag', async () => {
      const { repository, hasher, service } = setup();
      const user = await service.create({
        ...NEW_USER,
        mustChangePassword: true,
      });
      const newPassword = 'AnotherCorrectHorseBattery';

      await service.changePassword(user.id, NEW_USER.password, newPassword);

      const stored = await repository.findActiveById(user.id);
      expect(stored?.mustChangePassword).toBe(false);
      expect(stored?.passwordHash).not.toBe(user.passwordHash);
      await expect(
        hasher.verify(newPassword, stored!.passwordHash),
      ).resolves.toBe(true);
      await expect(
        hasher.verify(NEW_USER.password, stored!.passwordHash),
      ).resolves.toBe(false);
    });

    it('rejects an incorrect current password', async () => {
      const { service } = setup();
      const user = await service.create(NEW_USER);

      await expect(
        service.changePassword(
          user.id,
          'WrongCurrentPassword',
          'AnotherCorrectHorseBattery',
        ),
      ).rejects.toThrow('Current password is incorrect');
    });

    it('rejects a new password that violates the policy', async () => {
      const { service } = setup();
      const user = await service.create(NEW_USER);

      await expect(
        service.changePassword(user.id, NEW_USER.password, 'short'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects reusing the current password', async () => {
      const { service } = setup();
      const user = await service.create(NEW_USER);

      await expect(
        service.changePassword(user.id, NEW_USER.password, NEW_USER.password),
      ).rejects.toThrow('New password must differ from the current password');
    });

    it('rejects a missing user', async () => {
      const { service } = setup();

      await expect(
        service.changePassword(
          'missing',
          NEW_USER.password,
          'AnotherCorrectHorseBattery',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
