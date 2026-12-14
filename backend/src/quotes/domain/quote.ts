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
  createdAt: Date;
  expiresAt: Date;
}

export interface QuoteOwner {
  id: string;
  fullName: string;
  email: string;
}

export interface AdminQuote extends Quote {
  owner: QuoteOwner;
}

export interface AdminQuoteListOptions {
  search?: string;
  limit: number;
}

export interface CreateQuoteInput {
  address: string;
  monthlyConsumptionKwh: number;
  systemSizeKw: number;
  downPayment?: number;
}

export interface CreateQuoteOptions {
  expirationDays: number;
  now?: Date;
}

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/** Maximum number of newest quotes returned by the list endpoint. */
export const QUOTE_LIST_LIMIT = 50;

export function createQuote(
  ownerId: string,
  input: CreateQuoteInput,
  options: CreateQuoteOptions,
): Quote {
  const now = options.now ?? new Date();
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
    createdAt: now,
    expiresAt: new Date(
      now.getTime() + options.expirationDays * MILLISECONDS_PER_DAY,
    ),
  };
}
