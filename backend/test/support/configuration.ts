import type { Configuration } from '../../src/config/configuration.types.js';

export const TEST_JWT_SECRET = 'test-jwt-secret-that-is-at-least-32-characters';

export function createTestConfiguration(databaseUrl: string): Configuration {
  return {
    app: {
      profile: 'staging',
      nodeEnv: 'test',
      port: 4000,
      corsOrigins: [],
      swaggerEnabled: true,
      logLevel: 'silent',
    },
    auth: {
      provider: 'local',
      bcryptRounds: 4,
      jwt: {
        secret: TEST_JWT_SECRET,
        issuer: 'scaffolding-api-staging',
        audience: 'scaffolding-web-staging',
        accessTtlSeconds: 3600,
      },
    },
    quotes: {
      expirationDays: 7,
    },
    database: {
      url: databaseUrl,
    },
  };
}
