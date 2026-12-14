import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDataSourceOptions } from '../../src/database/data-source.js';
import { startTestDatabase } from './support/test-database.js';

describe('TypeORM migrations', () => {
  let container: StartedPostgreSqlContainer;
  let dataSource: DataSource;

  beforeAll(async () => {
    container = await startTestDatabase();
    dataSource = new DataSource(
      createDataSourceOptions(container.getConnectionUri()),
    );
    await dataSource.initialize();
    await dataSource.runMigrations();
  });

  afterAll(async () => {
    await dataSource.destroy();
    await container.stop();
  });

  it('records both migrations', async () => {
    const applied = await dataSource.query<{ name: string }[]>(
      'SELECT name FROM migrations ORDER BY id',
    );

    expect(applied.map((row) => row.name)).toEqual([
      'Init1797094231654',
      'AddUsersAndNoteOwners1797244201560',
    ]);
  });

  it('creates the users table with its columns and role check constraint', async () => {
    const columns = await dataSource.query<{ column_name: string }[]>(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' ORDER BY ordinal_position",
    );

    expect(columns.map((row) => row.column_name)).toEqual([
      'id',
      'username',
      'email',
      'password_hash',
      'role',
      'must_change_password',
      'created_at',
      'updated_at',
      'deleted_at',
    ]);

    const checks = await dataSource.query<{ conname: string }[]>(
      "SELECT conname FROM pg_constraint WHERE conname = 'CK_users_role'",
    );
    expect(checks).toHaveLength(1);

    await expect(
      dataSource.query(
        `INSERT INTO users ("id", "username", "email", "password_hash", "role") VALUES ($1, 'bad', 'bad@example.com', 'hash', 'superadmin')`,
        ['00000000-0000-4000-8000-000000000001'],
      ),
    ).rejects.toMatchObject({ code: '23514' });
  });

  it('creates the active-user unique indexes', async () => {
    const indexes = await dataSource.query<{ indexname: string }[]>(
      "SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND indexname IN ('UX_users_username_active', 'UX_users_email_active') ORDER BY indexname",
    );

    expect(indexes.map((row) => row.indexname)).toEqual([
      'UX_users_email_active',
      'UX_users_username_active',
    ]);
  });
});
