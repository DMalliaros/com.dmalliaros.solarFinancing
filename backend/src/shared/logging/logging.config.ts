import type { Options } from 'pino-http';
import type { Configuration } from '../../config/configuration.types.js';
import { RoutingURL } from '../routing-url.js';
import { generateCorrelationId } from '../correlation/correlation.contract.js';
import { getCorrelationId } from '../correlation/correlation.context.js';

// Mirrors the global prefix in app.setup.ts and Nest's URI versioning scheme.
const HEALTH_PATH = `/api/v${RoutingURL.V1}/${RoutingURL.health.v1.root}`;
const DOCS_PATH_PREFIX = `/${RoutingURL.swagger.root}`;

function requestPath(url: string | undefined): string {
  return url?.split('?')[0] ?? '';
}

function isQuietPath(path: string): boolean {
  return path === HEALTH_PATH || path.startsWith(DOCS_PATH_PREFIX);
}

type RequestLogFieldsInput = {
  method?: string;
  url?: string;
  user?: unknown;
  query?: unknown;
  body?: unknown;
};

function requestLogFields(
  req: RequestLogFieldsInput,
  res: { statusCode: number },
  responseTime: number,
): Record<string, unknown> {
  return {
    method: req.method,
    path: requestPath(req.url),
    query: req.query,
    status: res.statusCode,
    durationMs: responseTime,
    user: req.user,
    body: req.body,
  };
}

export function createPinoHttpOptions(config: Configuration): Options {
  const { nodeEnv, logLevel } = config.app;
  const isProduction = nodeEnv === 'production';
  const isTest = nodeEnv === 'test';

  return {
    level: logLevel,
    // pino-pretty is a development dependency: production always emits JSON,
    // and tests stay quiet and free of transport workers.
    ...(isProduction || isTest
      ? {}
      : {
          transport: {
            target: 'pino-pretty',
            options: {
              singleLine: true,
              translateTime: 'SYS:standard',
            },
          },
        }),
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'res.headers["set-cookie"]',
        'req.body.password',
        'req.body.currentPassword',
        'req.body.newPassword',
        'req.body.temporaryPassword',
        'res.body.temporaryPassword',
        // customSuccessObject/customErrorObject emit body at the top level, so
        // the req.body.* paths above do not match those records.
        'body.password',
        'body.currentPassword',
        'body.newPassword',
        'body.temporaryPassword',
      ],
      censor: '[Redacted]',
    },
    genReqId: () => getCorrelationId() ?? generateCorrelationId(),
    // Evaluated when the request logger is created, inside the correlation
    // context installed by the correlation middleware, so every application
    // log made through PinoLogger carries the ID.
    customProps: () => ({ correlationId: getCorrelationId() }),
    customLogLevel: (req, res, error) => {
      if (error || res.statusCode >= 500) {
        return 'error';
      }
      if (res.statusCode >= 400) {
        return 'warn';
      }
      return isQuietPath(requestPath(req.url)) ? 'debug' : 'info';
    },
    customSuccessObject: (req, res, value) =>
      requestLogFields(req, res, value.responseTime),
    customErrorObject: (req, res, error, value) => ({
      ...requestLogFields(req, res, value.responseTime),
      err: error,
    }),
  };
}
