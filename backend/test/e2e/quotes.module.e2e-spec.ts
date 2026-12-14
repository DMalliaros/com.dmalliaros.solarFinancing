import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { randomUUID } from 'node:crypto';
import { Test, type TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CONFIGURATION } from '../../src/config/configuration.js';
import { ConfigurationModule } from '../../src/config/configuration.module.js';
import { DatabaseModule } from '../../src/database/database.module.js';
import { QuotesModule } from '../../src/quotes/quotes.module.js';
import { QuotesService } from '../../src/quotes/service/quotes.service.js';
import { createTestConfiguration } from '../support/configuration.js';
import { applyMigrations } from './support/migrations.js';
import { startTestDatabase } from './support/test-database.js';

describe('QuotesModule', () => {
  let container: StartedPostgreSqlContainer;
  let databaseUrl: string;

  beforeAll(async () => {
    container = await startTestDatabase();
    databaseUrl = container.getConnectionUri();
    await applyMigrations(databaseUrl);
  });

  afterAll(async () => {
    await container.stop();
  });

  it('resolves QuotesService and persists owner-scoped quotes through Postgres', async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [ConfigurationModule, DatabaseModule, QuotesModule],
    })
      .overrideProvider(CONFIGURATION)
      .useValue(createTestConfiguration(databaseUrl))
      .compile();

    try {
      const database = moduleRef.get(DataSource);
      const ownerId = randomUUID();
      await database.query(
        `INSERT INTO users ("id", "full_name", "email", "password_hash") VALUES ($1, 'Owner', 'owner@example.com', 'hash')`,
        [ownerId],
      );

      const service = moduleRef.get(QuotesService);
      const quote = await service.create(ownerId, {
        address: '12 Solar Street, Athens',
        monthlyConsumptionKwh: 500,
        systemSizeKw: 5,
        downPayment: 1000,
      });

      expect(quote.expiresAt.getTime() - quote.createdAt.getTime()).toBe(
        7 * 24 * 60 * 60 * 1000,
      );
      await expect(service.getForOwner(ownerId, quote.id)).resolves.toEqual(
        quote,
      );
      await expect(service.list(ownerId)).resolves.toEqual([quote]);

      const rows = await database.query<{ count: number }[]>(
        'SELECT count(*)::int AS count FROM quotes',
      );

      expect(rows[0].count).toBe(1);
    } finally {
      await moduleRef.close();
    }
  });
});
