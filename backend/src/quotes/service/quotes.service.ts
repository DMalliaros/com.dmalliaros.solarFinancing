import type { AdminQuote, CreateQuoteInput, Quote } from '../domain/quote.js';

export abstract class QuotesService {
  abstract create(ownerId: string, input: CreateQuoteInput): Promise<Quote>;

  abstract getForOwner(ownerId: string, quoteId: string): Promise<Quote>;

  abstract list(ownerId: string): Promise<Quote[]>;

  abstract listAll(search?: string): Promise<AdminQuote[]>;
}
