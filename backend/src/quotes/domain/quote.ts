import { randomUUID } from 'node:crypto';
import {
  calculateQuotePricing,
  type QuoteOffer,
  type RiskBand,
} from './pricing.js';

export interface Quote {
  id: string;
  ownerId: string;
  address: string;
  monthlyConsumptionKwh: number;
  systemSizeKw: number;
  downPayment: number;
  currency: string;
  systemPrice: number;
  principal: number;
  riskBand: RiskBand;
  apr: number;
  offers: QuoteOffer[];
  createdAt: string;
}

export interface CreateQuoteInput {
  address: string;
  monthlyConsumptionKwh: number;
  systemSizeKw: number;
  downPayment?: number;
}

export function createQuote(
  ownerId: string,
  input: CreateQuoteInput,
  now: Date = new Date(),
): Quote {
  const downPayment = input.downPayment ?? 0;
  const pricing = calculateQuotePricing({
    monthlyConsumptionKwh: input.monthlyConsumptionKwh,
    systemSizeKw: input.systemSizeKw,
    downPayment,
  });

  return {
    id: randomUUID(),
    ownerId,
    address: input.address,
    monthlyConsumptionKwh: input.monthlyConsumptionKwh,
    systemSizeKw: input.systemSizeKw,
    downPayment,
    ...pricing,
    createdAt: now.toISOString(),
  };
}
