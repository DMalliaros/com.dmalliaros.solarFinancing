import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { App } from 'supertest/types.js';
import { AppModule } from '../../../src/app.module.js';
import { configureApp } from '../../../src/app.setup.js';
import { TEST_JWT_SECRET } from '../../support/configuration.js';
import { TestSupportModule } from './test-support.module.js';

export interface TestApp {
  app: INestApplication<App>;
  close(): Promise<void>;
}

export interface CreateTestAppOptions {
  databaseUrl: string;
  corsOrigin?: string;
}

export async function createTestApp(
  options: CreateTestAppOptions,
): Promise<TestApp> {
  const originalDatabaseUrl = process.env.DATABASE_URL;
  const originalCorsOrigin = process.env.CORS_ORIGIN;
  const originalJwtSecret = process.env.JWT_SECRET;

  process.env.DATABASE_URL = options.databaseUrl;
  process.env.JWT_SECRET = TEST_JWT_SECRET;
  if (options.corsOrigin !== undefined) {
    process.env.CORS_ORIGIN = options.corsOrigin;
  }

  const restoreEnv = () => {
    restore('DATABASE_URL', originalDatabaseUrl);
    restore('CORS_ORIGIN', originalCorsOrigin);
    restore('JWT_SECRET', originalJwtSecret);
  };

  try {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule, TestSupportModule],
    }).compile();

    const app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    return {
      app,
      async close() {
        try {
          await app.close();
        } finally {
          restoreEnv();
        }
      },
    };
  } catch (error) {
    restoreEnv();
    throw error;
  }
}

function restore(name: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}
