import { UnauthorizedException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { JwtStrategy } from '../../../src/auth/strategies/jwt.strategy.js';
import { Role } from '../../../src/users/domain/role.js';
import { createTestConfiguration } from '../../support/configuration.js';

const USER_ID = '3f0f4c2a-7b1d-4f3e-9a8b-1c2d3e4f5a6b';

const strategy = new JwtStrategy(
  createTestConfiguration('postgres://user:pass@localhost:5432/db'),
);

describe('JwtStrategy.validate', () => {
  it('maps a valid payload to the auth principal', () => {
    expect(
      strategy.validate({
        sub: USER_ID,
        email: 'alice@example.com',
        fullName: 'Alice Smith',
        role: Role.Admin,
        pwdChangeRequired: true,
      }),
    ).toEqual({
      userId: USER_ID,
      email: 'alice@example.com',
      fullName: 'Alice Smith',
      role: Role.Admin,
      mustChangePassword: true,
    });
  });

  it('rejects payloads with an invalid shape', () => {
    const invalidPayloads: unknown[] = [
      null,
      'not-an-object',
      {
        sub: 'not-a-uuid',
        email: 'alice@example.com',
        fullName: 'Alice Smith',
        role: Role.User,
        pwdChangeRequired: false,
      },
      {
        sub: USER_ID,
        email: '',
        fullName: 'Alice Smith',
        role: Role.User,
        pwdChangeRequired: false,
      },
      {
        sub: USER_ID,
        email: 'alice@example.com',
        fullName: '',
        role: Role.User,
        pwdChangeRequired: false,
      },
      {
        sub: USER_ID,
        email: 'alice@example.com',
        fullName: 'Alice Smith',
        role: 'owner',
        pwdChangeRequired: false,
      },
      {
        sub: USER_ID,
        email: 'alice@example.com',
        fullName: 'Alice Smith',
        role: Role.User,
        pwdChangeRequired: 'false',
      },
    ];

    for (const payload of invalidPayloads) {
      expect(() => strategy.validate(payload)).toThrow(UnauthorizedException);
    }
  });
});
