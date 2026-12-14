import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { Role } from '../../../src/users/domain/role.js';
import { UsersService } from '../../../src/users/service/users.service.js';

export const DEFAULT_PASSWORD = 'CorrectHorseBatteryStaple';

export interface SeedUserOptions {
  username?: string;
  email?: string;
  password?: string;
  role?: Role;
  mustChangePassword?: boolean;
}

export interface SeededUser {
  id: string;
  username: string;
  email: string;
  password: string;
  role: Role;
  mustChangePassword: boolean;
}

export async function seedUser(
  app: INestApplication,
  options: SeedUserOptions = {},
): Promise<SeededUser> {
  const username = options.username ?? 'alice';
  const email = options.email ?? `${username}@example.com`;
  const password = options.password ?? DEFAULT_PASSWORD;
  const role = options.role ?? Role.User;

  const user = await app.get(UsersService).create({
    username,
    email,
    password,
    role,
    mustChangePassword: options.mustChangePassword ?? false,
  });

  return {
    id: user.id,
    username: user.username,
    email: user.email,
    password,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
  };
}

export async function loginAs(
  app: INestApplication,
  username: string,
  password: string,
): Promise<string> {
  const response = await request(app.getHttpServer())
    .post('/api/v1/auth/login')
    .send({ username, password })
    .expect(200);

  return (response.body as { accessToken: string }).accessToken;
}

export function bearer(token: string): string {
  return `Bearer ${token}`;
}
