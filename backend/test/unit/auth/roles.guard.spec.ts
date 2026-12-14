import 'reflect-metadata';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import { Roles } from '../../../src/auth/decorators/roles.decorator.js';
import { RolesGuard } from '../../../src/auth/guards/roles.guard.js';
import { Role } from '../../../src/users/domain/role.js';
import {
  createGuardContext,
  methodHandler,
} from '../../support/execution-context.js';

class TestController {
  open(): void {}

  @Roles(Role.Admin)
  adminOnly(): void {}
}

@Roles(Role.Admin)
class ClassRolesController {
  handler(): void {}
}

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  it('allows routes without role metadata', () => {
    const { context } = createGuardContext(
      methodHandler(TestController, 'open'),
      TestController,
    );

    expect(guard.canActivate(context)).toBe(true);
  });

  it('allows a matching role', () => {
    const { context } = createGuardContext(
      methodHandler(TestController, 'adminOnly'),
      TestController,
      { user: { role: Role.Admin } },
    );

    expect(guard.canActivate(context)).toBe(true);
  });

  it('rejects a mismatched role', () => {
    const { context } = createGuardContext(
      methodHandler(TestController, 'adminOnly'),
      TestController,
      { user: { role: Role.User } },
    );

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('rejects an unauthenticated request on a role-protected route', () => {
    const { context } = createGuardContext(
      methodHandler(TestController, 'adminOnly'),
      TestController,
    );

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('honours class-level role metadata', () => {
    const adminContext = createGuardContext(
      methodHandler(ClassRolesController, 'handler'),
      ClassRolesController,
      { user: { role: Role.Admin } },
    );
    expect(guard.canActivate(adminContext.context)).toBe(true);

    const userContext = createGuardContext(
      methodHandler(ClassRolesController, 'handler'),
      ClassRolesController,
      { user: { role: Role.User } },
    );
    expect(() => guard.canActivate(userContext.context)).toThrow(
      ForbiddenException,
    );
  });
});
