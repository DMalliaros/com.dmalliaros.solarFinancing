import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type {
  AdminQuote,
  AdminQuoteListOptions,
  Quote,
} from '../domain/quote.js';
import { QuoteEntity } from './quote.entity.js';
import type { QuoteRepository } from './quote.repository.js';

@Injectable()
export class TypeOrmQuoteRepository implements QuoteRepository {
  constructor(
    @InjectRepository(QuoteEntity)
    private readonly quotes: Repository<QuoteEntity>,
  ) {}

  async findByIdForOwner(id: string, ownerId: string): Promise<Quote | null> {
    const row = await this.quotes.findOne({ where: { id, ownerId } });
    return row ? toQuote(row) : null;
  }

  async findAllByOwner(ownerId: string, limit: number): Promise<Quote[]> {
    const rows = await this.quotes.find({
      where: { ownerId },
      order: { createdAt: 'DESC' },
      take: limit,
    });
    return rows.map(toQuote);
  }

  async findAllWithOwner(
    options: AdminQuoteListOptions,
  ): Promise<AdminQuote[]> {
    const query = this.quotes
      .createQueryBuilder('quote')
      .innerJoinAndSelect('quote.owner', 'owner')
      .orderBy('quote.createdAt', 'DESC')
      .take(options.limit);

    const search = options.search?.trim();
    if (search) {
      const pattern = `%${escapeLikePattern(search)}%`;
      query.where(
        "(owner.fullName ILIKE :pattern ESCAPE '\\' OR owner.email ILIKE :pattern ESCAPE '\\')",
        { pattern },
      );
    }

    const rows = await query.getMany();
    return Promise.all(
      rows.map(async (row) => {
        const owner = await row.owner;
        if (!owner) {
          throw new Error(
            'Admin quote query returned a quote without an owner',
          );
        }
        return {
          ...toQuote(row),
          owner: {
            id: owner.id,
            fullName: owner.fullName,
            email: owner.email,
          },
        };
      }),
    );
  }

  async save(quote: Quote): Promise<void> {
    await this.quotes.insert({
      id: quote.id,
      ownerId: quote.ownerId,
      address: quote.address,
      monthlyConsumptionKwh: quote.monthlyConsumptionKwh.toFixed(3),
      systemSizeKw: quote.systemSizeKw.toFixed(3),
      downPayment: quote.downPayment.toFixed(2),
      currency: quote.currency,
      systemPrice: quote.systemPrice.toFixed(2),
      principal: quote.principal.toFixed(2),
      riskBand: quote.riskBand,
      apr: quote.apr.toFixed(2),
      offers: quote.offers,
      createdAt: quote.createdAt.toISOString(),
      expiresAt: quote.expiresAt.toISOString(),
    });
  }
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

function toQuote(row: QuoteEntity): Quote {
  return {
    id: row.id,
    ownerId: row.ownerId,
    address: row.address,
    monthlyConsumptionKwh: Number(row.monthlyConsumptionKwh),
    systemSizeKw: Number(row.systemSizeKw),
    downPayment: Number(row.downPayment),
    currency: row.currency,
    systemPrice: Number(row.systemPrice),
    principal: Number(row.principal),
    riskBand: row.riskBand,
    apr: Number(row.apr),
    offers: row.offers,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
  };
}
