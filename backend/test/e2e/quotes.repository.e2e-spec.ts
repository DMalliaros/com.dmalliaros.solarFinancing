import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createDataSourceOptions } from '../../src/database/data-source.js';
import { createQuote, type Quote } from '../../src/quotes/domain/quote.js';
import { QuoteEntity } from '../../src/quotes/repository/quote.entity.js';
import { TypeOrmQuoteRepository } from '../../src/quotes/repository/typeorm-quote.repository.js';
import { startTestDatabase } from './support/test-database.js';

describe('TypeOrmQuoteRepository', () => {
  let container: StartedPostgreSqlContainer;
  let dataSource: DataSource;
  let repository: TypeOrmQuoteRepository;

  beforeAll(async () => {
    container = await startTestDatabase();
    dataSource = new DataSource(
      createDataSourceOptions(container.getConnectionUri()),
    );
    await dataSource.initialize();
    await dataSource.runMigrations();
    repository = new TypeOrmQuoteRepository(
      dataSource.getRepository(QuoteEntity),
    );
  });

  afterAll(async () => {
    await dataSource.destroy();
    await container.stop();
  });

  beforeEach(async () => {
    await dataSource.query('TRUNCATE quotes, users');
  });

  async function seedOwner(fullName: string, email: string): Promise<string> {
    const id = randomUUID();
    await dataSource.query(
      `INSERT INTO users ("id", "full_name", "email", "password_hash") VALUES ($1, $2, $3, 'hash')`,
      [id, fullName, email],
    );
    return id;
  }

  function buildQuote(ownerId: string, address: string): Quote {
    return createQuote(
      ownerId,
      {
        address,
        monthlyConsumptionKwh: 500,
        systemSizeKw: 5,
        downPayment: 1000,
      },
      { expirationDays: 7 },
    );
  }

  it('persists and reads quotes scoped to their owner', async () => {
    const ownerId = await seedOwner('alice', 'alice@example.com');
    const otherOwnerId = await seedOwner('bob', 'bob@example.com');

    const quote = buildQuote(ownerId, 'Alice home');
    const otherQuote = buildQuote(otherOwnerId, 'Bob home');

    await repository.save(quote);
    await repository.save(otherQuote);

    await expect(
      repository.findByIdForOwner(quote.id, ownerId),
    ).resolves.toEqual(quote);
    await expect(
      repository.findByIdForOwner(quote.id, otherOwnerId),
    ).resolves.toBeNull();
    await expect(
      repository.findByIdForOwner(randomUUID(), ownerId),
    ).resolves.toBeNull();
    await expect(repository.findAllByOwner(ownerId, 50)).resolves.toEqual([
      quote,
    ]);
    await expect(repository.findAllByOwner(otherOwnerId, 50)).resolves.toEqual([
      otherQuote,
    ]);
  });

  it('returns at most the requested number of newest quotes', async () => {
    const ownerId = await seedOwner('alice', 'alice@example.com');
    for (let index = 0; index < 3; index += 1) {
      const quote = createQuote(
        ownerId,
        {
          address: `Home ${index}`,
          monthlyConsumptionKwh: 500,
          systemSizeKw: 5,
          downPayment: 1000,
        },
        {
          expirationDays: 7,
          now: new Date(Date.UTC(2026, 0, 1, 0, 0, index)),
        },
      );
      await repository.save(quote);
    }

    const latestTwo = await repository.findAllByOwner(ownerId, 2);

    expect(latestTwo.map((quote) => quote.address)).toEqual([
      'Home 2',
      'Home 1',
    ]);
  });

  it('lists all quotes with owner info and filters by owner name or email', async () => {
    const aliceId = await seedOwner('Alice Smith', 'alice@example.com');
    const bobId = await seedOwner('Bob Jones', 'bob@example.com');
    const aliceQuote = createQuote(
      aliceId,
      {
        address: 'Alice home',
        monthlyConsumptionKwh: 500,
        systemSizeKw: 5,
        downPayment: 1000,
      },
      { expirationDays: 7, now: new Date('2026-01-01T00:00:00.000Z') },
    );
    const bobQuote = createQuote(
      bobId,
      {
        address: 'Bob home',
        monthlyConsumptionKwh: 500,
        systemSizeKw: 5,
        downPayment: 1000,
      },
      { expirationDays: 7, now: new Date('2026-01-02T00:00:00.000Z') },
    );
    await repository.save(aliceQuote);
    await repository.save(bobQuote);

    const all = await repository.findAllWithOwner({
      search: 'example.com',
      limit: 50,
    });
    expect(all).toEqual([
      {
        ...bobQuote,
        owner: {
          id: bobId,
          fullName: 'Bob Jones',
          email: 'bob@example.com',
        },
      },
      {
        ...aliceQuote,
        owner: {
          id: aliceId,
          fullName: 'Alice Smith',
          email: 'alice@example.com',
        },
      },
    ]);

    await expect(
      repository
        .findAllWithOwner({ search: ' ALICE ', limit: 50 })
        .then((quotes) => quotes.map((quote) => quote.id)),
    ).resolves.toEqual([aliceQuote.id]);
    await expect(
      repository
        .findAllWithOwner({ search: 'bob@example.com', limit: 50 })
        .then((quotes) => quotes.map((quote) => quote.id)),
    ).resolves.toEqual([bobQuote.id]);
    await expect(
      repository.findAllWithOwner({ search: '%', limit: 50 }),
    ).resolves.toEqual([]);
    await expect(
      repository.findAllWithOwner({ search: '_', limit: 50 }),
    ).resolves.toEqual([]);
    await expect(
      repository.findAllWithOwner({ search: 'example.com', limit: 1 }),
    ).resolves.toHaveLength(1);
  });

  it('rejects quotes for unknown users and deletes quotes when the user is hard-deleted', async () => {
    const quote = buildQuote(randomUUID(), 'Orphan');
    await expect(repository.save(quote)).rejects.toMatchObject({
      code: '23503',
    });

    const ownerId = await seedOwner('alice', 'alice@example.com');
    const owned = buildQuote(ownerId, 'Alice home');
    await repository.save(owned);

    await dataSource.query('DELETE FROM users WHERE "id" = $1', [ownerId]);

    const rows = await dataSource.query<{ count: number }[]>(
      'SELECT count(*)::int AS count FROM quotes WHERE "id" = $1',
      [owned.id],
    );
    expect(rows).toEqual([{ count: 0 }]);
  });
});
