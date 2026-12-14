import { ApiProperty } from '@nestjs/swagger';
import type { AdminQuote, QuoteOwner } from '../domain/quote.js';
import { populateQuoteResponse, QuoteResponse } from './quote.response.js';

export class AdminQuoteOwnerResponse {
  @ApiProperty({
    description: 'The unique identifier of the quote owner',
    example: '3f0f4c2a-7b1d-4f3e-9a8b-1c2d3e4f5a6b',
  })
  id!: string;

  @ApiProperty({ example: 'Alice Smith' })
  fullName!: string;

  @ApiProperty({ example: 'alice@example.com' })
  email!: string;

  static from(owner: QuoteOwner): AdminQuoteOwnerResponse {
    const response = new AdminQuoteOwnerResponse();
    response.id = owner.id;
    response.fullName = owner.fullName;
    response.email = owner.email;
    return response;
  }
}

export class AdminQuoteResponse extends QuoteResponse {
  @ApiProperty({
    description: 'The user who owns the quote',
    type: AdminQuoteOwnerResponse,
  })
  owner!: AdminQuoteOwnerResponse;

  static fromAdminQuote(quote: AdminQuote): AdminQuoteResponse {
    const response = populateQuoteResponse(new AdminQuoteResponse(), quote);
    response.owner = AdminQuoteOwnerResponse.from(quote.owner);
    return response;
  }
}

export class AdminQuoteListResponse {
  @ApiProperty({
    description: 'Quotes across all users, newest first',
    type: AdminQuoteResponse,
    isArray: true,
  })
  results!: AdminQuoteResponse[];

  static from(quotes: AdminQuote[]): AdminQuoteListResponse {
    const response = new AdminQuoteListResponse();
    response.results = quotes.map((quote) =>
      AdminQuoteResponse.fromAdminQuote(quote),
    );
    return response;
  }
}
