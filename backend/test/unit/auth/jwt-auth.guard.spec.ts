import 'reflect-metadata';
import { UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { Public } from '../../../src/auth/decorators/public.decorator.js';
import { JwtAuthGuard } from '../../../src/auth/guards/jwt-auth.guard.js';
import type { AuthPrincipal } from '../../../src/auth/domain/authenticated-user.js';
import { Role } from '../../../src/users/domain/role.js';
import {
  createGuardContext,
  methodHandler,
} from '../../support/execution-context.js';

class TestController {
  @Public()
  publicRoute(): void {}

  protectedRoute(): void {}
}

const PRINCIPAL: AuthPrincipal = {
  userId: '3f0f4c2a-7b1d-4f3e-9a8b-1c2d3e4f5a6b',
  email: 'alice@example.com',
  fullName: 'Alice Smith',
  role: Role.User,
  mustChangePassword: false,
};

describe('JwtAuthGuard', () => {
  const guard = new JwtAuthGuard(new Reflector());

  it('allows public routes without invoking passport', async () => {
    const { context } = createGuardContext(
      methodHandler(TestController, 'publicRoute'),
      TestController,
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('returns the authenticated principal from handleRequest', () => {
    expect(guard.handleRequest(null, PRINCIPAL)).toBe(PRINCIPAL);
  });

  it('turns a missing user into a generic 401', () => {
    expect(() => guard.handleRequest(null, false)).toThrow(
      UnauthorizedException,
    );
    expect(() => guard.handleRequest(null, false)).toThrow(
      'Invalid or missing access token',
    );
  });

  it('rethrows an authentication error', () => {
    const error = new UnauthorizedException('Invalid or missing access token');

    expect(() => guard.handleRequest(error, false)).toThrow(error);
  });

  it('sets WWW-Authenticate on 401 authentication failures', async () => {
    const error = new UnauthorizedException('Invalid or missing access token');
    const passportProto = Object.getPrototypeOf(JwtAuthGuard.prototype) as {
      canActivate: (...args: unknown[]) => Promise<boolean>;
    };
    const spy = vi
      .spyOn(passportProto, 'canActivate')
      .mockRejectedValueOnce(error);
    const { context, setHeader } = createGuardContext(
      methodHandler(TestController, 'protectedRoute'),
      TestController,
    );

    await expect(guard.canActivate(context)).rejects.toBe(error);
    expect(setHeader).toHaveBeenCalledWith('WWW-Authenticate', 'Bearer');
    spy.mockRestore();
  });

  it('does not set WWW-Authenticate on unexpected errors', async () => {
    const error = new Error('unexpected failure');
    const passportProto = Object.getPrototypeOf(JwtAuthGuard.prototype) as {
      canActivate: (...args: unknown[]) => Promise<boolean>;
    };
    const spy = vi
      .spyOn(passportProto, 'canActivate')
      .mockRejectedValueOnce(error);
    const { context, setHeader } = createGuardContext(
      methodHandler(TestController, 'protectedRoute'),
      TestController,
    );

    await expect(guard.canActivate(context)).rejects.toBe(error);
    expect(setHeader).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
