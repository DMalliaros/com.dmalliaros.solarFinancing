import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PasswordHasher } from '../../shared/password/password-hasher.js';
import {
  isPassword,
  PASSWORD_POLICY_MESSAGE,
} from '../domain/password-policy.js';
import { Role } from '../domain/role.js';
import {
  DuplicateEmailError,
  DuplicateUsernameError,
} from '../domain/user-errors.js';
import {
  createUser,
  normalizeEmail,
  normalizeUsername,
  type User,
} from '../domain/user.js';
import { UserRepository } from '../repository/user.repository.js';
import type {
  CreateUserCommand,
  ResetPasswordResult,
  UsersService,
} from './users.service.js';

@Injectable()
export class UsersServiceImpl implements UsersService {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  async create(command: CreateUserCommand): Promise<User> {
    const username = normalizeUsername(command.username);
    const email = normalizeEmail(command.email);

    if (!isPassword(command.password)) {
      throw new BadRequestException(PASSWORD_POLICY_MESSAGE);
    }

    if (await this.users.findActiveByUsername(username)) {
      throw new ConflictException('Username already exists');
    }
    if (await this.users.findActiveByEmail(email)) {
      throw new ConflictException('Email already exists');
    }

    const passwordHash = await this.hasher.hash(command.password);
    const user = createUser({
      username,
      email,
      passwordHash,
      role: command.role,
      mustChangePassword: command.mustChangePassword ?? false,
    });

    try {
      await this.users.save(user);
    } catch (error) {
      if (error instanceof DuplicateUsernameError) {
        throw new ConflictException('Username already exists');
      }
      if (error instanceof DuplicateEmailError) {
        throw new ConflictException('Email already exists');
      }
      throw error;
    }

    return user;
  }

  async getActive(userId: string): Promise<User> {
    const user = await this.users.findActiveById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async remove(userId: string, actingUserId: string): Promise<void> {
    if (userId.toLowerCase() === actingUserId.toLowerCase()) {
      throw new ConflictException('You cannot remove your own account');
    }

    const target = await this.getActive(userId);

    if (target.role === Role.Admin) {
      const activeAdmins = await this.users.countActiveAdmins();
      if (activeAdmins <= 1) {
        throw new ConflictException('Cannot remove the last active admin');
      }
    }

    const now = new Date().toISOString();
    await this.users.save({
      ...target,
      deletedAt: now,
      updatedAt: now,
    });
  }

  async resetPassword(userId: string): Promise<ResetPasswordResult> {
    const target = await this.getActive(userId);
    const temporaryPassword = randomBytes(18).toString('base64url');
    const passwordHash = await this.hasher.hash(temporaryPassword);
    const now = new Date().toISOString();
    const user: User = {
      ...target,
      passwordHash,
      mustChangePassword: true,
      updatedAt: now,
    };

    await this.users.save(user);

    return { user, temporaryPassword };
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const user = await this.getActive(userId);

    const currentMatches = await this.hasher.verify(
      currentPassword,
      user.passwordHash,
    );
    if (!currentMatches) {
      throw new BadRequestException('Current password is incorrect');
    }

    if (!isPassword(newPassword)) {
      throw new BadRequestException(PASSWORD_POLICY_MESSAGE);
    }

    if (await this.hasher.verify(newPassword, user.passwordHash)) {
      throw new BadRequestException(
        'New password must differ from the current password',
      );
    }

    const passwordHash = await this.hasher.hash(newPassword);
    await this.users.save({
      ...user,
      passwordHash,
      mustChangePassword: false,
      updatedAt: new Date().toISOString(),
    });
  }
}
