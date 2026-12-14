import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { randomUUID } from 'node:crypto';
import { Test, type TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CONFIGURATION } from '../../src/config/configuration.js';
import { ConfigurationModule } from '../../src/config/configuration.module.js';
import { DatabaseModule } from '../../src/database/database.module.js';
import { NotesModule } from '../../src/notes/notes.module.js';
import { NotesService } from '../../src/notes/service/notes.service.js';
import { createTestConfiguration } from '../support/configuration.js';
import { applyMigrations } from './support/migrations.js';
import { startTestDatabase } from './support/test-database.js';

describe('NotesModule', () => {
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

  it('resolves NotesService and persists owner-scoped notes through Postgres', async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [ConfigurationModule, DatabaseModule, NotesModule],
    })
      .overrideProvider(CONFIGURATION)
      .useValue(createTestConfiguration(databaseUrl))
      .compile();

    try {
      const database = moduleRef.get(DataSource);
      const ownerId = randomUUID();
      await database.query(
        `INSERT INTO users ("id", "username", "email", "password_hash") VALUES ($1, 'owner', 'owner@example.com', 'hash')`,
        [ownerId],
      );

      const service = moduleRef.get(NotesService);
      const note = await service.create(ownerId, 'Buy milk');

      await expect(service.list(ownerId)).resolves.toEqual([note]);

      const rows = await database.query<{ count: number }[]>(
        'SELECT count(*)::int AS count FROM notes',
      );

      expect(rows[0].count).toBe(1);
    } finally {
      await moduleRef.close();
    }
  });
});
