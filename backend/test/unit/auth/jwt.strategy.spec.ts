import { UnauthorizedException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { JwtStrategy } from '../../../src/auth/strategies/jwt.strategy.js';
import { Role } from '../../../src/users/domain/role.js';
import { createTestConfiguration } from '../../support/configuration.js';

const USER_ID = '3f0f4c2a-7b1d-4f3e-9a8b-1c2d3e4f5a6b';

const strategy = new JwtStrategy(
  createTestConfiguration('postgres://solar_financing:solar_financing@localhost:5432/solar_financing'),
);

describe('JwtStrategy.validate', () => {
  it('maps a valid payload to the auth principal', () => {
    expect(
      strategy.validate({
        sub: USER_ID,
        username: 'alice',
        role: Role.Admin,
        pwdChangeRequired: true,
      }),
    ).toEqual({
      userId: USER_ID,
      username: 'alice',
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
        username: 'alice',
        role: Role.User,
        pwdChangeRequired: false,
      },
      { sub: USER_ID, username: '', role: Role.User, pwdChangeRequired: false },
      {
        sub: USER_ID,
        username: 'alice',
        role: 'owner',
        pwdChangeRequired: false,
      },
      {
        sub: USER_ID,
        username: 'alice',
        role: Role.User,
        pwdChangeRequired: 'false',
      },
    ];

    for (const payload of invalidPayloads) {
      expect(() => strategy.validate(payload)).toThrow(UnauthorizedException);
    }
  });
});
