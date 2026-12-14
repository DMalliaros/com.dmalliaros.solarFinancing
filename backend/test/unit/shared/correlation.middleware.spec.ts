import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { getCorrelationId } from '../../../src/shared/correlation/correlation.context.js';
import { createCorrelationMiddleware } from '../../../src/shared/correlation/correlation.middleware.js';

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const VALID_ID = '3f0f4c2a-7b1d-4f3e-9a8b-1c2d3e4f5a6b';

function createRequest(value: string | string[] | undefined): Request {
  return { headers: { 'x-correlation-id': value } } as unknown as Request;
}

interface ResponseSpy {
  res: Response;
  setHeader: ReturnType<typeof vi.fn>;
}

function createResponse(): ResponseSpy {
  const setHeader = vi.fn();
  return { res: { setHeader } as unknown as Response, setHeader };
}

describe('correlation middleware', () => {
  it('echoes a valid ID and exposes it to the request context', () => {
    const warn = vi.fn();
    const { res, setHeader } = createResponse();
    let observed: string | undefined;
    const next: NextFunction = () => {
      observed = getCorrelationId();
    };

    createCorrelationMiddleware(warn)(createRequest(VALID_ID), res, next);

    expect(setHeader).toHaveBeenCalledWith('X-Correlation-ID', VALID_ID);
    expect(observed).toBe(VALID_ID);
    expect(getCorrelationId()).toBeUndefined();
    expect(warn).not.toHaveBeenCalled();
  });

  it('generates and echoes an ID when the header is absent', () => {
    const warn = vi.fn();
    const { res, setHeader } = createResponse();
    const next = vi.fn();

    createCorrelationMiddleware(warn)(createRequest(undefined), res, next);

    const [, generated] = setHeader.mock.calls[0] as [string, string];

    expect(generated).toMatch(UUID_V4);
    expect(next).toHaveBeenCalledOnce();
    expect(warn).not.toHaveBeenCalled();
  });

  it('replaces an invalid ID, warns with the reason, and never logs the raw value', () => {
    const warn = vi.fn();
    const { res, setHeader } = createResponse();
    const next = vi.fn();
    const raw = 'not-a-uuid';
    const req = createRequest(raw);

    createCorrelationMiddleware(warn)(req, res, next);

    const [, generated] = setHeader.mock.calls[0] as [string, string];

    expect(generated).toMatch(UUID_V4);
    expect(generated).not.toBe(raw);
    expect(req.headers['x-correlation-id']).toBe(generated);
    expect(warn).toHaveBeenCalledWith('Replaced invalid correlation ID', {
      header: 'X-Correlation-ID',
      rejection: 'invalid-length',
    });
    expect(JSON.stringify(warn.mock.calls)).not.toContain(raw);
    expect(next).toHaveBeenCalledOnce();
  });

  it('replaces duplicated headers', () => {
    const warn = vi.fn();
    const { res } = createResponse();
    const next = vi.fn();

    createCorrelationMiddleware(warn)(
      createRequest([VALID_ID, VALID_ID]),
      res,
      next,
    );

    expect(warn).toHaveBeenCalledWith('Replaced invalid correlation ID', {
      header: 'X-Correlation-ID',
      rejection: 'duplicate',
    });
  });
});
