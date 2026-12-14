import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CONFIGURATION,
  type Configuration,
} from '../../config/configuration.js';
import {
  createQuote,
  QUOTE_LIST_LIMIT,
  type AdminQuote,
  type CreateQuoteInput,
  type Quote,
} from '../domain/quote.js';
import { InvalidDownPaymentError } from '../domain/quote-errors.js';
import { QuoteRepository } from '../repository/quote.repository.js';
import type { QuotesService } from './quotes.service.js';

@Injectable()
export class QuotesServiceImpl implements QuotesService {
  constructor(
    private readonly quotes: QuoteRepository,
    @Inject(CONFIGURATION) private readonly config: Configuration,
  ) {}

  async create(ownerId: string, input: CreateQuoteInput): Promise<Quote> {
    try {
      const quote = createQuote(ownerId, input, {
        expirationDays: this.config.quotes.expirationDays,
      });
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
    return this.quotes.findAllByOwner(ownerId, QUOTE_LIST_LIMIT);
  }

  async listAll(search?: string): Promise<AdminQuote[]> {
    return this.quotes.findAllWithOwner({
      search,
      limit: QUOTE_LIST_LIMIT,
    });
  }
}
