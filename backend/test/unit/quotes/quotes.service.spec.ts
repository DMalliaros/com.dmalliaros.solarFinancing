import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import type { Quote } from '../../../src/quotes/domain/quote.js';
import { QuoteRepository } from '../../../src/quotes/repository/quote.repository.js';
import { QuotesServiceImpl } from '../../../src/quotes/service/quotes.service.impl.js';
import { createTestConfiguration } from '../../support/configuration.js';

const OWNER_ID = '00000000-0000-4000-8000-000000000001';
const OTHER_OWNER_ID = '00000000-0000-4000-8000-000000000002';

class InMemoryQuoteRepository extends QuoteRepository {
  private readonly quotes: Quote[] = [];

  async findByIdForOwner(id: string, ownerId: string): Promise<Quote | null> {
    return (
      this.quotes.find(
        (quote) => quote.id === id && quote.ownerId === ownerId,
      ) ?? null
    );
  }

  async findAllByOwner(ownerId: string, limit: number): Promise<Quote[]> {
    return this.quotes
      .filter((quote) => quote.ownerId === ownerId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  async save(quote: Quote): Promise<void> {
    this.quotes.push(quote);
  }
}

const INPUT = {
  address: '12 Solar Street, Athens',
  monthlyConsumptionKwh: 500,
  systemSizeKw: 5,
  downPayment: 1000,
};

const DAY_MS = 24 * 60 * 60 * 1000;

function createService(
  repository: QuoteRepository,
  expirationDays = 7,
): QuotesServiceImpl {
  const config = createTestConfiguration(
    'postgres://user:pass@localhost:5432/db',
  );
  config.quotes.expirationDays = expirationDays;
  return new QuotesServiceImpl(repository, config);
}

describe('QuotesServiceImpl', () => {
  it('creates and stores a quote for the owner', async () => {
    const repository = new InMemoryQuoteRepository();
    const service = createService(repository);

    const quote = await service.create(OWNER_ID, INPUT);

    expect(quote.ownerId).toBe(OWNER_ID);
    expect(quote.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(quote.createdAt).toBeInstanceOf(Date);
    expect(quote.createdAt.getTime()).not.toBeNaN();
    expect(quote.expiresAt.getTime() - quote.createdAt.getTime()).toBe(
      7 * DAY_MS,
    );
    expect(quote.offers).toHaveLength(3);
    await expect(service.getForOwner(OWNER_ID, quote.id)).resolves.toEqual(
      quote,
    );
    await expect(service.list(OWNER_ID)).resolves.toEqual([quote]);
  });

  it('uses the configured expiration window', async () => {
    const service = createService(new InMemoryQuoteRepository(), 14);

    const quote = await service.create(OWNER_ID, INPUT);

    expect(quote.expiresAt.getTime() - quote.createdAt.getTime()).toBe(
      14 * DAY_MS,
    );
  });

  it('rejects a down payment that covers the whole system price', async () => {
    const service = createService(new InMemoryQuoteRepository());

    await expect(
      service.create(OWNER_ID, { ...INPUT, downPayment: 6000 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('hides quotes from other owners and reports missing quotes as not found', async () => {
    const service = createService(new InMemoryQuoteRepository());
    const quote = await service.create(OWNER_ID, INPUT);

    await expect(
      service.getForOwner(OTHER_OWNER_ID, quote.id),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.getForOwner(OWNER_ID, '00000000-0000-4000-8000-000000000099'),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.list(OTHER_OWNER_ID)).resolves.toEqual([]);
  });

  it('lists the owner quotes newest first', async () => {
    const repository = new InMemoryQuoteRepository();
    const older: Quote = {
      id: '00000000-0000-4000-8000-000000000010',
      ownerId: OWNER_ID,
      address: 'Older',
      monthlyConsumptionKwh: 300,
      systemSizeKw: 4,
      downPayment: 0,
      currency: 'EUR',
      systemPrice: 4800,
      principal: 4800,
      riskBand: 'B',
      apr: 8.9,
      offers: [],
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      expiresAt: new Date('2026-01-08T00:00:00.000Z'),
    };
    const newer: Quote = {
      ...older,
      id: '00000000-0000-4000-8000-000000000011',
      address: 'Newer',
      createdAt: new Date('2026-01-02T00:00:00.000Z'),
      expiresAt: new Date('2026-01-09T00:00:00.000Z'),
    };
    const other: Quote = {
      ...older,
      id: '00000000-0000-4000-8000-000000000012',
      ownerId: OTHER_OWNER_ID,
      address: 'Other',
      createdAt: new Date('2026-01-03T00:00:00.000Z'),
      expiresAt: new Date('2026-01-10T00:00:00.000Z'),
    };
    await repository.save(older);
    await repository.save(newer);
    await repository.save(other);

    const service = createService(repository);

    const listed = await service.list(OWNER_ID);
    expect(listed.map((quote) => quote.address)).toEqual(['Newer', 'Older']);
  });

  it('returns only the latest 50 quotes', async () => {
    const repository = new InMemoryQuoteRepository();
    const baseTime = new Date('2026-01-01T00:00:00.000Z').getTime();
    for (let index = 0; index < 55; index += 1) {
      await repository.save({
        id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
        ownerId: OWNER_ID,
        address: `Quote ${index}`,
        monthlyConsumptionKwh: 300,
        systemSizeKw: 4,
        downPayment: 0,
        currency: 'EUR',
        systemPrice: 4800,
        principal: 4800,
        riskBand: 'B',
        apr: 8.9,
        offers: [],
        createdAt: new Date(baseTime + index * 1000),
        expiresAt: new Date(baseTime + index * 1000 + 7 * DAY_MS),
      });
    }

    const service = createService(repository);
    const listed = await service.list(OWNER_ID);

    expect(listed).toHaveLength(50);
    expect(listed[0].address).toBe('Quote 54');
    expect(listed[49].address).toBe('Quote 5');
  });
});
