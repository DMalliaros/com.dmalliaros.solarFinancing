import 'reflect-metadata';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import { AllowWhenPasswordChangeRequired } from '../../../src/auth/decorators/allow-password-change-required.decorator.js';
import { Public } from '../../../src/auth/decorators/public.decorator.js';
import { MustChangePasswordGuard } from '../../../src/auth/guards/must-change-password.guard.js';
import {
  createGuardContext,
  methodHandler,
} from '../../support/execution-context.js';

class TestController {
  restricted(): void {}

  @AllowWhenPasswordChangeRequired()
  changePassword(): void {}

  @Public()
  publicRoute(): void {}
}

describe('MustChangePasswordGuard', () => {
  const guard = new MustChangePasswordGuard(new Reflector());

  it('allows public routes', () => {
    const { context } = createGuardContext(
      methodHandler(TestController, 'publicRoute'),
      TestController,
      { user: { mustChangePassword: true } },
    );

    expect(guard.canActivate(context)).toBe(true);
  });

  it('allows routes annotated for password change', () => {
    const { context } = createGuardContext(
      methodHandler(TestController, 'changePassword'),
      TestController,
      { user: { mustChangePassword: true } },
    );

    expect(guard.canActivate(context)).toBe(true);
  });

  it('allows users who do not need to change their password', () => {
    const { context } = createGuardContext(
      methodHandler(TestController, 'restricted'),
      TestController,
      { user: { mustChangePassword: false } },
    );

    expect(guard.canActivate(context)).toBe(true);
  });

  it('allows requests with no principal to pass through', () => {
    const { context } = createGuardContext(
      methodHandler(TestController, 'restricted'),
      TestController,
    );

    expect(guard.canActivate(context)).toBe(true);
  });

  it('blocks users who must change their password', () => {
    const { context } = createGuardContext(
      methodHandler(TestController, 'restricted'),
      TestController,
      { user: { mustChangePassword: true } },
    );

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    expect(() => guard.canActivate(context)).toThrow(
      'Password change required',
    );
  });
});
