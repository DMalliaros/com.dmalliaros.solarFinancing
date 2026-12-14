import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { Role } from '../../../src/users/domain/role.js';
import { UsersService } from '../../../src/users/service/users.service.js';

export const DEFAULT_PASSWORD = 'CorrectHorseBatteryStaple';

export interface SeedUserOptions {
  fullName?: string;
  email?: string;
  password?: string;
  role?: Role;
  mustChangePassword?: boolean;
}

export interface SeededUser {
  id: string;
  fullName: string;
  email: string;
  password: string;
  role: Role;
  mustChangePassword: boolean;
}

export async function seedUser(
  app: INestApplication,
  options: SeedUserOptions = {},
): Promise<SeededUser> {
  const fullName = options.fullName ?? 'Alice Smith';
  const email = options.email ?? 'alice@example.com';
  const password = options.password ?? DEFAULT_PASSWORD;
  const role = options.role ?? Role.User;

  const user = await app.get(UsersService).create({
    fullName,
    email,
    password,
    role,
    mustChangePassword: options.mustChangePassword ?? false,
  });

  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    password,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
  };
}

export async function loginAs(
  app: INestApplication,
  email: string,
  password: string,
): Promise<string> {
  const response = await request(app.getHttpServer())
    .post('/api/v1/auth/login')
    .send({ email, password })
    .expect(200);

  return (response.body as { accessToken: string }).accessToken;
}

export interface AuthenticatedUser extends SeededUser {
  token: string;
}

export async function createUser(
  app: INestApplication,
  options: SeedUserOptions = {},
): Promise<AuthenticatedUser> {
  const user = await seedUser(app, options);
  const token = await loginAs(app, user.email, user.password);
  return { ...user, token };
}

export async function createAdmin(
  app: INestApplication,
  options: SeedUserOptions = {},
): Promise<AuthenticatedUser> {
  return createUser(app, {
    fullName: 'Admin User',
    email: 'admin@example.com',
    ...options,
    role: Role.Admin,
  });
}

export function bearer(token: string): string {
  return `Bearer ${token}`;
}
