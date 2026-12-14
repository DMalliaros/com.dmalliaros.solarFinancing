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

export function stagingConfiguration(env: NodeJS.ProcessEnv): Configuration {
  const nodeEnv = readNodeEnv(env);

  return {
    app: {
      profile: 'staging',
      nodeEnv,
      port: readPort(env),
      corsOrigins: readCorsOrigins(env),
      swaggerEnabled: readBoolean(env, 'SWAGGER_ENABLED', true),
      logLevel: readLogLevel(env, nodeEnv === 'test' ? 'silent' : 'info'),
    },
    auth: {
      provider: 'local',
      bcryptRounds: 10,
      jwt: {
        secret: requireSecret(env, 'JWT_SECRET', 32),
        issuer: 'scaffolding-api-staging',
        audience: 'scaffolding-web-staging',
        accessTtlSeconds: 3600,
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
