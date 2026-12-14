import { describe, expect, it } from 'vitest';
import { Role } from '../../../src/users/domain/role.js';
import {
  createUser,
  normalizeEmail,
  normalizeUsername,
} from '../../../src/users/domain/user.js';

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('user domain', () => {
  it('normalizes usernames and emails', () => {
    expect(normalizeUsername('  Alice.Admin ')).toBe('alice.admin');
    expect(normalizeEmail('  Alice@Example.COM ')).toBe('alice@example.com');
  });

  it('creates a user with normalized identity, UUID, timestamps, and defaults', () => {
    const user = createUser({
      username: '  Alice ',
      email: ' Alice@Example.com ',
      passwordHash: '$2b$12$hash',
      role: Role.User,
    });

    expect(user.id).toMatch(UUID_V4);
    expect(user.username).toBe('alice');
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
      username: 'admin',
      email: 'admin@example.com',
      passwordHash: '$2b$12$hash',
      role: Role.Admin,
      mustChangePassword: true,
    });

    expect(user.mustChangePassword).toBe(true);
    expect(user.role).toBe(Role.Admin);
  });
});
