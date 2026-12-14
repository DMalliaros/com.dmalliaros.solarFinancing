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

  it('records the migrations in order', async () => {
    const applied = await dataSource.query<{ name: string }[]>(
      'SELECT name FROM migrations ORDER BY id',
    );

    expect(applied.map((row) => row.name)).toEqual([
      'AddUsers1797244201560',
      'CreateQuotes1797266452386',
      'ReplaceUsernameWithFullName1797273598308',
    ]);
  });

  it('creates the users table with its columns and role check constraint', async () => {
    const columns = await dataSource.query<{ column_name: string }[]>(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' ORDER BY ordinal_position",
    );

    expect(columns.map((row) => row.column_name)).toEqual([
      'id',
      'full_name',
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
        `INSERT INTO users ("id", "full_name", "email", "password_hash", "role") VALUES ($1, 'bad', 'bad@example.com', 'hash', 'superadmin')`,
        ['00000000-0000-4000-8000-000000000001'],
      ),
    ).rejects.toMatchObject({ code: '23514' });
  });

  it('creates the quotes table with its columns, risk-band constraint, indexes, and owner FK', async () => {
    const columns = await dataSource.query<{ column_name: string }[]>(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'quotes' ORDER BY ordinal_position",
    );

    expect(columns.map((row) => row.column_name)).toEqual([
      'id',
      'owner_id',
      'address',
      'monthly_consumption_kwh',
      'system_size_kw',
      'down_payment',
      'currency',
      'system_price',
      'principal',
      'risk_band',
      'apr',
      'offers',
      'created_at',
      'expires_at',
    ]);

    const checks = await dataSource.query<{ conname: string }[]>(
      "SELECT conname FROM pg_constraint WHERE conname = 'CK_quotes_risk_band'",
    );
    expect(checks).toHaveLength(1);

    const indexes = await dataSource.query<{ indexname: string }[]>(
      "SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'IX_quotes_owner_id'",
    );
    expect(indexes.map((row) => row.indexname)).toEqual(['IX_quotes_owner_id']);

    const foreignKeys = await dataSource.query<
      { conname: string; confdeltype: string }[]
    >(
      "SELECT conname, confdeltype FROM pg_constraint WHERE conname = 'FK_quotes_owner' AND contype = 'f'",
    );

    expect(foreignKeys).toEqual([
      { conname: 'FK_quotes_owner', confdeltype: 'c' },
    ]);
  });

  it('keeps only the active-email unique index after replacing username', async () => {
    const indexes = await dataSource.query<{ indexname: string }[]>(
      "SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND indexname IN ('UX_users_username_active', 'UX_users_email_active') ORDER BY indexname",
    );

    expect(indexes.map((row) => row.indexname)).toEqual([
      'UX_users_email_active',
    ]);

    const columns = await dataSource.query<
      { data_type: string; character_maximum_length: number }[]
    >(
      "SELECT data_type, character_maximum_length FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'full_name'",
    );

    expect(columns).toEqual([
      { data_type: 'character varying', character_maximum_length: 100 },
    ]);
  });

  it('enforces the quotes owner foreign key, risk band, and cascade delete', async () => {
    const ownerId = '00000000-0000-4000-8000-000000000002';
    const quoteId = '00000000-0000-4000-8000-000000000003';

    await dataSource.query(
      `INSERT INTO users ("id", "full_name", "email", "password_hash") VALUES ($1, 'Owner', 'owner@example.com', 'hash')`,
      [ownerId],
    );

    await expect(
      dataSource.query(
        `INSERT INTO quotes ("id", "owner_id", "address", "monthly_consumption_kwh", "system_size_kw", "down_payment", "system_price", "principal", "risk_band", "apr", "offers", "created_at", "expires_at") VALUES ($1, $2, 'orphan', 500, 5, 0, 6000, 6000, 'A', 6.9, '[]', now(), now() + INTERVAL '7 days')`,
        [quoteId, '00000000-0000-4000-8000-000000000099'],
      ),
    ).rejects.toMatchObject({ code: '23503' });

    await expect(
      dataSource.query(
        `INSERT INTO quotes ("id", "owner_id", "address", "monthly_consumption_kwh", "system_size_kw", "down_payment", "system_price", "principal", "risk_band", "apr", "offers", "created_at", "expires_at") VALUES ($1, $2, 'bad-band', 500, 5, 0, 6000, 6000, 'D', 6.9, '[]', now(), now() + INTERVAL '7 days')`,
        [quoteId, ownerId],
      ),
    ).rejects.toMatchObject({ code: '23514' });

    await dataSource.query(
      `INSERT INTO quotes ("id", "owner_id", "address", "monthly_consumption_kwh", "system_size_kw", "down_payment", "system_price", "principal", "risk_band", "apr", "offers", "created_at", "expires_at") VALUES ($1, $2, 'owned', 500, 5, 0, 6000, 6000, 'A', 6.9, '[]', now(), now() + INTERVAL '7 days')`,
      [quoteId, ownerId],
    );

    const currencyRows = await dataSource.query<{ currency: string }[]>(
      `SELECT "currency" FROM quotes WHERE "id" = $1`,
      [quoteId],
    );
    expect(currencyRows).toEqual([{ currency: 'EUR' }]);

    await dataSource.query(`DELETE FROM users WHERE "id" = $1`, [ownerId]);

    const rows = await dataSource.query<{ count: number }[]>(
      `SELECT count(*)::int AS count FROM quotes WHERE "id" = $1`,
      [quoteId],
    );
    expect(rows).toEqual([{ count: 0 }]);
  });

  it('allows users with the same full name but enforces unique active emails', async () => {
    await dataSource.query(
      `INSERT INTO users ("id", "full_name", "email", "password_hash") VALUES ($1, 'Alice Smith', 'first@example.com', 'hash')`,
      ['00000000-0000-4000-8000-000000000010'],
    );
    await dataSource.query(
      `INSERT INTO users ("id", "full_name", "email", "password_hash") VALUES ($1, 'Alice Smith', 'second@example.com', 'hash')`,
      ['00000000-0000-4000-8000-000000000011'],
    );

    await expect(
      dataSource.query(
        `INSERT INTO users ("id", "full_name", "email", "password_hash") VALUES ($1, 'Other', 'FIRST@example.com', 'hash')`,
        ['00000000-0000-4000-8000-000000000012'],
      ),
    ).rejects.toMatchObject({ code: '23505' });
  });
});
