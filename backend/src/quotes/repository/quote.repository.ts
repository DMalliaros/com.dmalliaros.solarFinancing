import type {
  AdminQuote,
  AdminQuoteListOptions,
  Quote,
} from '../domain/quote.js';

export abstract class QuoteRepository {
  abstract findByIdForOwner(id: string, ownerId: string): Promise<Quote | null>;

  abstract findAllByOwner(ownerId: string, limit: number): Promise<Quote[]>;

  abstract findAllWithOwner(
    options: AdminQuoteListOptions,
  ): Promise<AdminQuote[]>;

  abstract save(quote: Quote): Promise<void>;
}
