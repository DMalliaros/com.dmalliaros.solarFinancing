import { ApiProperty } from '@nestjs/swagger';
import { Role } from '../domain/role.js';
import type { User } from '../domain/user.js';

export type UserResponseSource = Pick<
  User,
  | 'id'
  | 'fullName'
  | 'email'
  | 'role'
  | 'mustChangePassword'
  | 'createdAt'
  | 'updatedAt'
>;

export class UserResponse {
  @ApiProperty({ example: '3f0f4c2a-7b1d-4f3e-9a8b-1c2d3e4f5a6b' })
  id!: string;

  @ApiProperty({ example: 'Alice Smith' })
  fullName!: string;

  @ApiProperty({ example: 'alice@example.com' })
  email!: string;

  @ApiProperty({ enum: Role, example: Role.User })
  role!: Role;

  @ApiProperty({ example: false })
  mustChangePassword!: boolean;

  @ApiProperty({ example: '2026-01-01T00:00:00.000Z', format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ example: '2026-01-01T00:00:00.000Z', format: 'date-time' })
  updatedAt!: string;

  static from(user: UserResponseSource): UserResponse {
    const response = new UserResponse();
    response.id = user.id;
    response.fullName = user.fullName;
    response.email = user.email;
    response.role = user.role;
    response.mustChangePassword = user.mustChangePassword;
    response.createdAt = user.createdAt;
    response.updatedAt = user.updatedAt;
    return response;
  }
}
