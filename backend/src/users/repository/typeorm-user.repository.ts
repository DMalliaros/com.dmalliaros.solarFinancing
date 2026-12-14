import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, QueryFailedError, Raw, Repository } from 'typeorm';
import { Role } from '../domain/role.js';
import {
  DuplicateEmailError,
  DuplicateUsernameError,
} from '../domain/user-errors.js';
import {
  normalizeEmail,
  normalizeUsername,
  type User,
} from '../domain/user.js';
import { UserEntity } from './user.entity.js';
import { UserRepository } from './user.repository.js';

@Injectable()
export class TypeOrmUserRepository implements UserRepository {
  constructor(
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
  ) {}

  async findActiveById(id: string): Promise<User | null> {
    const row = await this.users.findOne({
      where: { id, deletedAt: IsNull() },
    });
    return row ? this.toDomain(row) : null;
  }

  async findActiveByUsername(username: string): Promise<User | null> {
    const normalized = normalizeUsername(username);
    const row = await this.users.findOne({
      where: {
        username: Raw((alias) => `lower(${alias}) = :username`, {
          username: normalized,
        }),
        deletedAt: IsNull(),
      },
    });
    return row ? this.toDomain(row) : null;
  }

  async findActiveByEmail(email: string): Promise<User | null> {
    const normalized = normalizeEmail(email);
    const row = await this.users.findOne({
      where: {
        email: Raw((alias) => `lower(${alias}) = :email`, {
          email: normalized,
        }),
        deletedAt: IsNull(),
      },
    });
    return row ? this.toDomain(row) : null;
  }

  async countActiveAdmins(): Promise<number> {
    return this.users.count({
      where: { role: Role.Admin, deletedAt: IsNull() },
    });
  }

  async save(user: User): Promise<void> {
    try {
      await this.users.save(this.toEntity(user));
    } catch (error) {
      this.rethrowSaveError(error);
    }
  }

  private rethrowSaveError(error: unknown): never {
    if (error instanceof QueryFailedError) {
      const driverError = error.driverError as
        { code?: string; constraint?: string } | undefined;
      if (driverError?.code === '23505') {
        if (driverError.constraint === 'UX_users_username_active') {
          throw new DuplicateUsernameError();
        }
        if (driverError.constraint === 'UX_users_email_active') {
          throw new DuplicateEmailError();
        }
      }
    }
    throw error;
  }

  private toDomain(row: UserEntity): User {
    return {
      id: row.id,
      username: row.username,
      email: row.email,
      passwordHash: row.passwordHash,
      role: row.role,
      mustChangePassword: row.mustChangePassword,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    };
  }

  private toEntity(user: User): UserEntity {
    const entity = new UserEntity();
    entity.id = user.id;
    entity.username = user.username;
    entity.email = user.email;
    entity.passwordHash = user.passwordHash;
    entity.role = user.role;
    entity.mustChangePassword = user.mustChangePassword;
    entity.createdAt = new Date(user.createdAt);
    entity.updatedAt = new Date(user.updatedAt);
    entity.deletedAt = user.deletedAt ? new Date(user.deletedAt) : null;
    return entity;
  }
}
