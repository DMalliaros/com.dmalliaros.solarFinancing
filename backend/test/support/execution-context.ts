import type { ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { vi } from 'vitest';

export type AuthenticatedTestRequest = Request & { user?: unknown };

export interface GuardContext {
  context: ExecutionContext;
  request: AuthenticatedTestRequest;
  setHeader: ReturnType<typeof vi.fn>;
}

export function methodHandler(
  controller: new (...args: any[]) => unknown,
  methodName: string,
): (...args: any[]) => unknown {
  const descriptor = Object.getOwnPropertyDescriptor(
    controller.prototype,
    methodName,
  );
  if (!descriptor || typeof descriptor.value !== 'function') {
    throw new Error(`Method "${methodName}" was not found on the controller.`);
  }
  return descriptor.value as (...args: any[]) => unknown;
}

export function createGuardContext(
  handler: (...args: any[]) => unknown,
  controller: new (...args: any[]) => unknown,
  request: Partial<AuthenticatedTestRequest> = {},
): GuardContext {
  const fullRequest = { headers: {}, ...request } as AuthenticatedTestRequest;
  const setHeader = vi.fn();
  const context = {
    switchToHttp: () => ({
      getRequest: () => fullRequest,
      getResponse: () => ({ setHeader }),
    }),
    getHandler: () => handler,
    getClass: () => controller,
  } as unknown as ExecutionContext;

  return { context, request: fullRequest, setHeader };
}
