import type { Role } from '../domain/role.js';
import type { User } from '../domain/user.js';

export interface CreateUserCommand {
  fullName: string;
  email: string;
  password: string;
  role: Role;
  mustChangePassword?: boolean;
}

export interface ResetPasswordResult {
  user: User;
  temporaryPassword: string;
}

export abstract class UsersService {
  abstract create(command: CreateUserCommand): Promise<User>;

  abstract getActive(userId: string): Promise<User>;

  abstract remove(userId: string, actingUserId: string): Promise<void>;

  abstract resetPassword(userId: string): Promise<ResetPasswordResult>;

  abstract changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void>;
}
