import { describe, expect, it } from 'vitest';
import { createPinoHttpOptions } from '../../../src/shared/logging/logging.config.js';
import { createTestConfiguration } from '../../support/configuration.js';

describe('createPinoHttpOptions', () => {
  it('redacts authorization, cookies, and password fields', () => {
    const options = createPinoHttpOptions(
      createTestConfiguration('postgres://user:pass@localhost:5432/db'),
    );
    const redact = options.redact as { paths: string[] };

    expect(redact.paths).toEqual(
      expect.arrayContaining([
        'req.headers.authorization',
        'req.headers.cookie',
        'res.headers["set-cookie"]',
        'req.body.password',
        'req.body.currentPassword',
        'req.body.newPassword',
        'req.body.temporaryPassword',
        'res.body.temporaryPassword',
        'body.password',
        'body.currentPassword',
        'body.newPassword',
        'body.temporaryPassword',
      ]),
    );
  });

  it('logs the authenticated user, request body, and query parameters', () => {
    const options = createPinoHttpOptions(
      createTestConfiguration('postgres://user:pass@localhost:5432/db'),
    );
    const req = {
      method: 'POST',
      url: '/api/v1/quotes?page=2&active=true',
      user: { userId: 'user-1', role: 'user' },
      query: { page: '2', active: 'true' },
      body: { amount: 1000 },
    };
    const res = { statusCode: 201 };

    const success = (options.customSuccessObject as Function)(req, res, {
      responseTime: 12,
    });
    const failure = (options.customErrorObject as Function)(
      req,
      res,
      new Error('boom'),
      { responseTime: 12 },
    );

    for (const fields of [success, failure]) {
      expect(fields).toMatchObject({
        method: 'POST',
        path: '/api/v1/quotes',
        status: 201,
        durationMs: 12,
        query: { page: '2', active: 'true' },
        user: { userId: 'user-1', role: 'user' },
        body: { amount: 1000 },
      });
    }
  });
});
