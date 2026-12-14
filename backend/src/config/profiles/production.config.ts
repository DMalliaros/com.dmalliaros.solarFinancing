import {
  readBoolean,
  readCorsOrigins,
  readDatabaseUrl,
  readLogLevel,
  readNodeEnv,
  readPort,
  readPositiveInteger,
  requireSecret,
} from '../env.js';
import type { Configuration } from '../configuration.types.js';

export function productionConfiguration(env: NodeJS.ProcessEnv): Configuration {
  return {
    app: {
      profile: 'production',
      nodeEnv: readNodeEnv(env),
      port: readPort(env),
      corsOrigins: readCorsOrigins(env),
      swaggerEnabled: readBoolean(env, 'SWAGGER_ENABLED', false),
      logLevel: readLogLevel(env, 'info'),
    },
    auth: {
      provider: 'local',
      bcryptRounds: 12,
      jwt: {
        secret: requireSecret(env, 'JWT_SECRET', 32),
        issuer: 'scaffolding-api',
        audience: 'scaffolding-web',
        accessTtlSeconds: 900,
      },
    },
    quotes: {
      expirationDays: readPositiveInteger(env, 'QUOTE_EXPIRATION_DAYS', 7),
    },
    database: {
      url: readDatabaseUrl(env),
    },
  };
}
