import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  createQuote,
  type CreateQuoteInput,
  type Quote,
} from '../domain/quote.js';
import { InvalidDownPaymentError } from '../domain/quote-errors.js';
import { QuoteRepository } from '../repository/quote.repository.js';
import type { QuotesService } from './quotes.service.js';

@Injectable()
export class QuotesServiceImpl implements QuotesService {
  constructor(private readonly quotes: QuoteRepository) {}

  async create(ownerId: string, input: CreateQuoteInput): Promise<Quote> {
    try {
      const quote = createQuote(ownerId, input);
      await this.quotes.save(quote);
      return quote;
    } catch (error) {
      if (error instanceof InvalidDownPaymentError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }
  }

  async getForOwner(ownerId: string, quoteId: string): Promise<Quote> {
    const quote = await this.quotes.findByIdForOwner(quoteId, ownerId);
    if (!quote) {
      throw new NotFoundException('Quote not found');
    }
    return quote;
  }

  async list(ownerId: string): Promise<Quote[]> {
    const quotes = await this.quotes.findAllByOwner(ownerId);
    return [...quotes].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
}
