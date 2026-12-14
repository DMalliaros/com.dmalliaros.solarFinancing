import type { PinoLogger } from 'nestjs-pino';
import { describe, expect, it, vi } from 'vitest';
import { runWithCorrelation } from '../../../src/shared/correlation/correlation.context.js';
import { AppLogger } from '../../../src/shared/logging/app-logger.js';

function createLogger() {
  const methods = {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  };

  return {
    methods,
    appLogger: new AppLogger(methods as unknown as PinoLogger),
  };
}

describe('AppLogger', () => {
  it('logs fields unchanged outside a request context', () => {
    const { methods, appLogger } = createLogger();

    appLogger.info('quote created', { quoteId: 'quote-1' });

    expect(methods.info).toHaveBeenCalledWith(
      { quoteId: 'quote-1' },
      'quote created',
    );
  });

  it('merges the correlation ID inside a request context', () => {
    const { methods, appLogger } = createLogger();

    runWithCorrelation('correlation-id', () => {
      appLogger.warn('replaced invalid correlation ID', {
        rejection: 'invalid-format',
      });
    });

    expect(methods.warn).toHaveBeenCalledWith(
      { rejection: 'invalid-format', correlationId: 'correlation-id' },
      'replaced invalid correlation ID',
    );
  });

  it('sends an empty field object when no fields are provided', () => {
    const { methods, appLogger } = createLogger();

    appLogger.debug('outside');
    runWithCorrelation('correlation-id', () => appLogger.error('inside'));

    expect(methods.debug).toHaveBeenCalledWith({}, 'outside');
    expect(methods.error).toHaveBeenCalledWith(
      { correlationId: 'correlation-id' },
      'inside',
    );
  });
});
