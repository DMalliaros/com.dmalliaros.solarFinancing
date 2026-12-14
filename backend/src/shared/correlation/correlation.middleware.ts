import type { NextFunction, Request, Response } from 'express';
import {
  CORRELATION_ID_HEADER,
  resolveCorrelationId,
} from './correlation.contract.js';
import { runWithCorrelation } from './correlation.context.js';

export type CorrelationWarnLogger = (
  message: string,
  fields: Record<string, unknown>,
) => void;

/**
 * Registers the correlation ID on the response, then runs the rest of the
 * request inside the correlation context.
 *
 * This is a plain Express middleware so it can be installed with `app.use()`
 * before the body parser, module middleware, and the router. That ordering is
 * what guarantees the response header on every response, including 400s
 * produced by validation and 500s raised before a controller is reached.
 */
export function createCorrelationMiddleware(
  warn: CorrelationWarnLogger,
): (req: Request, res: Response, next: NextFunction) => void {
  return function correlationMiddleware(
    req: Request,
    res: Response,
    next: NextFunction,
  ): void {
    const resolution = resolveCorrelationId(
      req.headers[CORRELATION_ID_HEADER.toLowerCase()],
    );

    res.setHeader(CORRELATION_ID_HEADER, resolution.correlationId);

    // Normalize what later middleware sees (and what the request log records):
    // the effective ID, never the rejected raw value.
    req.headers[CORRELATION_ID_HEADER.toLowerCase()] = resolution.correlationId;

    runWithCorrelation(resolution.correlationId, () => {
      if (resolution.rejection) {
        warn('Replaced invalid correlation ID', {
          header: CORRELATION_ID_HEADER,
          rejection: resolution.rejection,
        });
      }

      next();
    });
  };
}
