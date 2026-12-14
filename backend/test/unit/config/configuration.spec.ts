import { describe, expect, it } from 'vitest';
import { loadConfiguration } from '../../../src/config/configuration.js';

const JWT_SECRET = 'a'.repeat(32);
const DATABASE_URL = 'postgres://user:pass@localhost:5432/db';

describe('configuration profiles', () => {
  it('selects the production profile when NODE_ENV=production', () => {
    const config = loadConfiguration({
      NODE_ENV: 'production',
      JWT_SECRET,
      DATABASE_URL,
    });

    expect(config.app.profile).toBe('production');
    expect(config.app.nodeEnv).toBe('production');
    expect(config.app.swaggerEnabled).toBe(false);
    expect(config.auth.provider).toBe('local');
    expect(config.auth.bcryptRounds).toBe(12);
    expect(config.auth.jwt.issuer).toBe('scaffolding-api');
    expect(config.auth.jwt.audience).toBe('scaffolding-web');
    expect(config.auth.jwt.accessTtlSeconds).toBe(900);
    expect(config.quotes.expirationDays).toBe(7);
  });

  it('normalizes NODE_ENV casing for profile selection and nodeEnv', () => {
    const config = loadConfiguration({
      NODE_ENV: 'Production',
      JWT_SECRET,
      DATABASE_URL,
    });

    expect(config.app.profile).toBe('production');
    expect(config.app.nodeEnv).toBe('production');
    expect(config.app.logLevel).toBe('info');

    const testConfig = loadConfiguration({
      NODE_ENV: 'TEST',
      JWT_SECRET,
      DATABASE_URL,
    });
    expect(testConfig.app.profile).toBe('staging');
    expect(testConfig.app.nodeEnv).toBe('test');
    expect(testConfig.app.logLevel).toBe('silent');
  });

  it('selects the staging profile for every non-production environment', () => {
    for (const nodeEnv of ['staging', 'test', 'development', undefined]) {
      const env =
        nodeEnv === undefined
          ? { JWT_SECRET, DATABASE_URL }
          : { NODE_ENV: nodeEnv, JWT_SECRET, DATABASE_URL };
      const config = loadConfiguration(env);

      expect(config.app.profile).toBe('staging');
      expect(config.auth.provider).toBe('local');
      expect(config.auth.bcryptRounds).toBe(10);
      expect(config.auth.jwt.issuer).toBe('scaffolding-api-staging');
      expect(config.auth.jwt.audience).toBe('scaffolding-web-staging');
      expect(config.auth.jwt.accessTtlSeconds).toBe(3600);
      expect(config.quotes.expirationDays).toBe(7);
      expect(config.app.swaggerEnabled).toBe(true);
    }
  });

  it('requires JWT_SECRET of at least 32 characters', () => {
    expect(() => loadConfiguration({})).toThrow(/JWT_SECRET/);
    expect(() => loadConfiguration({ JWT_SECRET: 'too-short' })).toThrow(
      /JWT_SECRET/,
    );
    expect(() =>
      loadConfiguration({ NODE_ENV: 'production', JWT_SECRET: 'too-short' }),
    ).toThrow(/JWT_SECRET/);
  });

  it('reads deployment overrides and parses lists and booleans', () => {
    const config = loadConfiguration({
      NODE_ENV: 'production',
      JWT_SECRET,
      PORT: '4200',
      CORS_ORIGIN: 'http://a.test, http://b.test ,',
      SWAGGER_ENABLED: 'true',
      LOG_LEVEL: 'debug',
      DATABASE_URL: 'postgres://u:p@db.example/app?sslmode=require',
      QUOTE_EXPIRATION_DAYS: '14',
    });

    expect(config.app.port).toBe(4200);
    expect(config.app.corsOrigins).toEqual(['http://a.test', 'http://b.test']);
    expect(config.app.swaggerEnabled).toBe(true);
    expect(config.app.logLevel).toBe('debug');
    expect(config.quotes.expirationDays).toBe(14);
    expect(config.database.url).toBe(
      'postgres://u:p@db.example/app?sslmode=require',
    );
  });

  it('uses safe defaults when optional variables are absent', () => {
    const config = loadConfiguration({
      NODE_ENV: 'test',
      JWT_SECRET,
      DATABASE_URL,
    });

    expect(config.app.port).toBe(4000);
    expect(config.app.corsOrigins).toEqual([]);
    expect(config.app.logLevel).toBe('silent');
    expect(config.app.nodeEnv).toBe('test');
    expect(config.database.url).toBe(DATABASE_URL);
    expect(config.quotes.expirationDays).toBe(7);
  });

  it('requires DATABASE_URL', () => {
    expect(() => loadConfiguration({ JWT_SECRET })).toThrow(/DATABASE_URL/);
    expect(() =>
      loadConfiguration({ NODE_ENV: 'production', JWT_SECRET }),
    ).toThrow(/DATABASE_URL/);
  });

  it('rejects invalid PORT and SWAGGER_ENABLED values', () => {
    expect(() =>
      loadConfiguration({ JWT_SECRET, DATABASE_URL, PORT: 'abc' }),
    ).toThrow(/PORT/);
    expect(() =>
      loadConfiguration({ JWT_SECRET, DATABASE_URL, PORT: '70000' }),
    ).toThrow(/PORT/);
    expect(() =>
      loadConfiguration({
        JWT_SECRET,
        DATABASE_URL,
        SWAGGER_ENABLED: 'maybe',
      }),
    ).toThrow(/SWAGGER_ENABLED/);
    expect(() =>
      loadConfiguration({
        JWT_SECRET,
        DATABASE_URL,
        QUOTE_EXPIRATION_DAYS: '0',
      }),
    ).toThrow(/QUOTE_EXPIRATION_DAYS/);
    expect(() =>
      loadConfiguration({
        JWT_SECRET,
        DATABASE_URL,
        QUOTE_EXPIRATION_DAYS: '1.5',
      }),
    ).toThrow(/QUOTE_EXPIRATION_DAYS/);
    expect(() =>
      loadConfiguration({
        JWT_SECRET,
        DATABASE_URL,
        QUOTE_EXPIRATION_DAYS: 'week',
      }),
    ).toThrow(/QUOTE_EXPIRATION_DAYS/);
  });
});
