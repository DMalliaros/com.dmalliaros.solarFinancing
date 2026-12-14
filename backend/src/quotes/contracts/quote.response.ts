import { ApiProperty } from '@nestjs/swagger';
import type { QuoteOffer, RiskBand } from '../domain/pricing.js';
import type { Quote } from '../domain/quote.js';

export class QuoteOfferResponse {
  @ApiProperty({ description: 'Loan term in years', example: 5 })
  termYears!: number;

  @ApiProperty({
    description: 'Annual percentage rate in percent',
    example: 6.9,
  })
  apr!: number;

  @ApiProperty({
    description: 'Principal amount financed in EUR',
    example: 5000,
  })
  principalUsed!: number;

  @ApiProperty({
    description: 'Monthly installment amount in EUR',
    example: 98.77,
  })
  monthlyPayment!: number;

  static from(offer: QuoteOffer): QuoteOfferResponse {
    const response = new QuoteOfferResponse();
    response.termYears = offer.termYears;
    response.apr = offer.apr;
    response.principalUsed = offer.principalUsed;
    response.monthlyPayment = offer.monthlyPayment;
    return response;
  }
}

export class QuoteResponse {
  @ApiProperty({
    description: 'The unique identifier of the quote',
    example: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
  })
  id!: string;

  @ApiProperty({ description: 'Currency code', example: 'EUR' })
  currency!: string;

  @ApiProperty({
    description: 'Installation address',
    example: '12 Solar Street, Athens',
  })
  address!: string;

  @ApiProperty({ description: 'Monthly consumption in kWh', example: 500 })
  monthlyConsumptionKwh!: number;

  @ApiProperty({ description: 'System size in kW', example: 5 })
  systemSizeKw!: number;

  @ApiProperty({ description: 'Down payment in EUR', example: 1000 })
  downPayment!: number;

  @ApiProperty({ description: 'System price in EUR', example: 6000 })
  systemPrice!: number;

  @ApiProperty({ description: 'Financed principal in EUR', example: 5000 })
  principal!: number;

  @ApiProperty({
    description: 'Assigned risk band',
    enum: ['A', 'B', 'C'],
    example: 'A',
  })
  riskBand!: RiskBand;

  @ApiProperty({
    description: 'Base annual percentage rate in percent',
    example: 6.9,
  })
  apr!: number;

  @ApiProperty({
    description: 'Installment offers for 5, 10, and 15 year terms',
    type: QuoteOfferResponse,
    isArray: true,
  })
  offers!: QuoteOfferResponse[];

  @ApiProperty({
    description: 'The date and time when the quote was created',
    example: '2026-12-14T00:00:00.000Z',
    format: 'date-time',
    type: Date,
  })
  createdAt!: Date;

  @ApiProperty({
    description: 'The date and time when the quote expires',
    example: '2026-12-21T00:00:00.000Z',
    format: 'date-time',
    type: Date,
  })
  expiresAt!: Date;

  static from(quote: Quote): QuoteResponse {
    return populateQuoteResponse(new QuoteResponse(), quote);
  }
}

export function populateQuoteResponse<T extends QuoteResponse>(
  response: T,
  quote: Quote,
): T {
  response.id = quote.id;
  response.currency = quote.currency;
  response.address = quote.address;
  response.monthlyConsumptionKwh = quote.monthlyConsumptionKwh;
  response.systemSizeKw = quote.systemSizeKw;
  response.downPayment = quote.downPayment;
  response.systemPrice = quote.systemPrice;
  response.principal = quote.principal;
  response.riskBand = quote.riskBand;
  response.apr = quote.apr;
  response.offers = quote.offers.map((offer) => QuoteOfferResponse.from(offer));
  response.createdAt = quote.createdAt;
  response.expiresAt = quote.expiresAt;
  return response;
}
