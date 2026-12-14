import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Quote } from '../domain/quote.js';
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
