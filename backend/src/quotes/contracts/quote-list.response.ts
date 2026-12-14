import { ApiProperty } from '@nestjs/swagger';
import type { Quote } from '../domain/quote.js';
import { QuoteResponse } from './quote.response.js';

export class QuoteListResponse {
  @ApiProperty({
    description: 'The current user quotes, newest first',
    type: QuoteResponse,
    isArray: true,
  })
  results!: QuoteResponse[];

  static from(quotes: Quote[]): QuoteListResponse {
    const response = new QuoteListResponse();
    response.results = quotes.map((quote) => QuoteResponse.from(quote));
    return response;
  }
}
