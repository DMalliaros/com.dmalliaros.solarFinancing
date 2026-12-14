import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { bearer } from './auth.js';

export interface CreateQuotePayload {
  address: string;
  monthlyConsumptionKwh: number;
  systemSizeKw: number;
  downPayment?: number;
}

export interface QuoteOfferBody {
  termYears: number;
  apr: number;
  principalUsed: number;
  monthlyPayment: number;
}

export interface QuoteBody {
  id: string;
  currency: string;
  address: string;
  monthlyConsumptionKwh: number;
  systemSizeKw: number;
  downPayment: number;
  systemPrice: number;
  principal: number;
  riskBand: 'A' | 'B' | 'C';
  apr: number;
  offers: QuoteOfferBody[];
  createdAt: string;
  expiresAt: string;
}

export const DEFAULT_QUOTE_PAYLOAD: CreateQuotePayload = {
  address: '12 Solar Street, Athens',
  monthlyConsumptionKwh: 500,
  systemSizeKw: 5,
};

export async function createQuoteViaApi(
  app: INestApplication,
  token: string,
  overrides: Partial<CreateQuotePayload> = {},
): Promise<QuoteBody> {
  const response = await request(app.getHttpServer())
    .post('/api/v1/quotes')
    .set('Authorization', bearer(token))
    .send({ ...DEFAULT_QUOTE_PAYLOAD, ...overrides })
    .expect(201);

  return response.body as QuoteBody;
}
