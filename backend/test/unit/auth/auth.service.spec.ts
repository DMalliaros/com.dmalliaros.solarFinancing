import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { describe, expect, it } from 'vitest';
import type {
  AuthenticatedUser,
  Credentials,
} from '../../../src/auth/domain/authenticated-user.js';
import { AuthProvider } from '../../../src/auth/provider/auth-provider.js';
import { AuthServiceImpl } from '../../../src/auth/service/auth.service.impl.js';
import { Role } from '../../../src/users/domain/role.js';
import { createTestConfiguration } from '../../support/configuration.js';

class StubAuthProvider extends AuthProvider {
  result: AuthenticatedUser | null = null;
  readonly calls: Credentials[] = [];

  async authenticate(
    credentials: Credentials,
  ): Promise<AuthenticatedUser | null> {
    this.calls.push(credentials);
    return this.result;
  }
}

const USER: AuthenticatedUser = {
  id: '3f0f4c2a-7b1d-4f3e-9a8b-1c2d3e4f5a6b',
  fullName: 'Alice Smith',
  email: 'alice@example.com',
  role: Role.Admin,
  mustChangePassword: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
};

function setup() {
  const config = createTestConfiguration(
    'postgres://user:pass@localhost:5432/db',
  );
  const jwt = new JwtService({
    secret: config.auth.jwt.secret,
    signOptions: {
      algorithm: 'HS256',
      expiresIn: config.auth.jwt.accessTtlSeconds,
      issuer: config.auth.jwt.issuer,
      audience: config.auth.jwt.audience,
    },
    verifyOptions: {
      algorithms: ['HS256'],
      issuer: config.auth.jwt.issuer,
      audience: config.auth.jwt.audience,
    },
  });
  const provider = new StubAuthProvider();
  const service = new AuthServiceImpl(provider, jwt, config);
  return { config, jwt, provider, service };
}

describe('AuthServiceImpl', () => {
  it('issues a signed access token and returns the user profile', async () => {
    const { config, jwt, provider, service } = setup();
    provider.result = USER;

    const result = await service.login({
      email: 'Alice@Example.com',
      password: 'CorrectHorseBatteryStaple',
    });

    expect(provider.calls).toEqual([
      { email: 'Alice@Example.com', password: 'CorrectHorseBatteryStaple' },
    ]);
    expect(result).toMatchObject({
      tokenType: 'Bearer',
      expiresIn: 3600,
      user: USER,
    });

    const payload = await jwt.verifyAsync<Record<string, unknown>>(
      result.accessToken,
      {
        algorithms: ['HS256'],
        issuer: config.auth.jwt.issuer,
        audience: config.auth.jwt.audience,
      },
    );

    expect(payload).toMatchObject({
      sub: USER.id,
      email: USER.email,
      fullName: USER.fullName,
      role: Role.Admin,
      pwdChangeRequired: true,
      iss: 'scaffolding-api-staging',
      aud: 'scaffolding-web-staging',
    });
    expect((payload.exp as number) - (payload.iat as number)).toBe(3600);
  });

  it('rejects invalid credentials without issuing a token', async () => {
    const { provider, service } = setup();
    provider.result = null;

    await expect(
      service.login({
        email: 'nobody@example.com',
        password: 'WrongPassword123',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      service.login({
        email: 'nobody@example.com',
        password: 'WrongPassword123',
      }),
    ).rejects.toThrow('Invalid credentials');
  });
});
