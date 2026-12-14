import { describe, expect, it } from 'vitest';
import { createPinoHttpOptions } from '../../../src/shared/logging/logging.config.js';
import { createTestConfiguration } from '../../support/configuration.js';

describe('createPinoHttpOptions', () => {
  it('redacts authorization, cookies, and password fields', () => {
    const options = createPinoHttpOptions(
      createTestConfiguration('postgres://notes:notes@localhost:5432/notes'),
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
      ]),
    );
  });
});
