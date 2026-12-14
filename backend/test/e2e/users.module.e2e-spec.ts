import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { Test, type TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CONFIGURATION } from '../../src/config/configuration.js';
import { ConfigurationModule } from '../../src/config/configuration.module.js';
import { DatabaseModule } from '../../src/database/database.module.js';
import { Role } from '../../src/users/domain/role.js';
import { UsersService } from '../../src/users/service/users.service.js';
import { UsersModule } from '../../src/users/users.module.js';
import { createTestConfiguration } from '../support/configuration.js';
import { applyMigrations } from './support/migrations.js';
import { startTestDatabase } from './support/test-database.js';

describe('UsersModule', () => {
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

  it('resolves UsersService, hashes with bcrypt, and persists the user', async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [ConfigurationModule, DatabaseModule, UsersModule],
    })
      .overrideProvider(CONFIGURATION)
      .useValue(createTestConfiguration(databaseUrl))
      .compile();

    try {
      const service = moduleRef.get(UsersService);
      const created = await service.create({
        fullName: ' Alice Smith ',
        email: ' Alice@Example.com ',
        password: 'CorrectHorseBatteryStaple',
        role: Role.Admin,
      });

      expect(created.fullName).toBe('Alice Smith');
      expect(created.email).toBe('alice@example.com');
      expect(created.passwordHash).toMatch(/^\$2[aby]\$04\$/);
      expect(created.passwordHash).not.toContain('CorrectHorseBatteryStaple');
      await expect(service.getActive(created.id)).resolves.toEqual(created);

      const database = moduleRef.get(DataSource);
      const rows = await database.query<{ count: number }[]>(
        'SELECT count(*)::int AS count FROM users',
      );
      expect(rows[0].count).toBe(1);
    } finally {
      await moduleRef.close();
    }
  });
});
