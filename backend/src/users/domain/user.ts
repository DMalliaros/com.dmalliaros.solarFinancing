import { randomUUID } from 'node:crypto';
import type { Role } from './role.js';

export interface User {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  role: Role;
  mustChangePassword: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface CreateUserInput {
  username: string;
  email: string;
  passwordHash: string;
  role: Role;
  mustChangePassword?: boolean;
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function createUser(input: CreateUserInput): User {
  const now = new Date().toISOString();

  return {
    id: randomUUID(),
    username: normalizeUsername(input.username),
    email: normalizeEmail(input.email),
    passwordHash: input.passwordHash,
    role: input.role,
    mustChangePassword: input.mustChangePassword ?? false,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
}
