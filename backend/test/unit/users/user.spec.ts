import { describe, expect, it } from 'vitest';
import { Role } from '../../../src/users/domain/role.js';
import {
  createUser,
  normalizeEmail,
  normalizeFullName,
} from '../../../src/users/domain/user.js';

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('user domain', () => {
  it('normalizes full names and emails', () => {
    expect(normalizeFullName('  Alice Smith ')).toBe('Alice Smith');
    expect(normalizeEmail('  Alice@Example.COM ')).toBe('alice@example.com');
  });

  it('creates a user with normalized identity, UUID, timestamps, and defaults', () => {
    const user = createUser({
      fullName: '  Alice Smith ',
      email: ' Alice@Example.com ',
      passwordHash: '$2b$12$hash',
      role: Role.User,
    });

    expect(user.id).toMatch(UUID_V4);
    expect(user.fullName).toBe('Alice Smith');
    expect(user.email).toBe('alice@example.com');
    expect(user.passwordHash).toBe('$2b$12$hash');
    expect(user.role).toBe(Role.User);
    expect(user.mustChangePassword).toBe(false);
    expect(user.deletedAt).toBeNull();
    expect(user.createdAt).toBe(user.updatedAt);
    expect(Number.isNaN(Date.parse(user.createdAt))).toBe(false);
  });

  it('honours mustChangePassword when provided', () => {
    const user = createUser({
      fullName: 'Admin User',
      email: 'admin@example.com',
      passwordHash: '$2b$12$hash',
      role: Role.Admin,
      mustChangePassword: true,
    });

    expect(user.mustChangePassword).toBe(true);
    expect(user.role).toBe(Role.Admin);
  });
});
