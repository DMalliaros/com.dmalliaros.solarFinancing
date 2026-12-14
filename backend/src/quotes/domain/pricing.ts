import { InvalidDownPaymentError } from './quote-errors.js';

export const QUOTE_CURRENCY = 'EUR' as const;
export const PRICE_PER_KW = 1200;
export const TERM_YEARS = [5, 10, 15] as const;

export const RISK_BAND_A_MIN_CONSUMPTION_KWH = 400;
export const RISK_BAND_A_MAX_SYSTEM_SIZE_KW = 6;
export const RISK_BAND_B_MIN_CONSUMPTION_KWH = 250;

export type RiskBand = 'A' | 'B' | 'C';

export const BASE_APR_BY_RISK_BAND: Record<RiskBand, number> = {
  A: 6.9,
  B: 8.9,
  C: 11.9,
};

export interface QuoteOffer {
  termYears: number;
  apr: number;
  principalUsed: number;
  monthlyPayment: number;
}

export interface PricingInput {
  monthlyConsumptionKwh: number;
  systemSizeKw: number;
  downPayment: number;
}

export interface PricingResult {
  currency: typeof QUOTE_CURRENCY;
  systemPrice: number;
  principal: number;
  riskBand: RiskBand;
  apr: number;
  offers: QuoteOffer[];
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateSystemPrice(systemSizeKw: number): number {
  return roundMoney(systemSizeKw * PRICE_PER_KW);
}

export function determineRiskBand(
  monthlyConsumptionKwh: number,
  systemSizeKw: number,
): RiskBand {
  if (
    monthlyConsumptionKwh >= RISK_BAND_A_MIN_CONSUMPTION_KWH &&
    systemSizeKw <= RISK_BAND_A_MAX_SYSTEM_SIZE_KW
  ) {
    return 'A';
  }
  if (monthlyConsumptionKwh >= RISK_BAND_B_MIN_CONSUMPTION_KWH) {
    return 'B';
  }
  return 'C';
}

export function calculateMonthlyPayment(
  principal: number,
  aprPercent: number,
  termYears: number,
): number {
  if (principal <= 0) {
    return 0;
  }

  const monthlyRate = aprPercent / 100 / 12;
  const months = termYears * 12;

  if (monthlyRate === 0) {
    return roundMoney(principal / months);
  }

  const payment =
    (principal * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -months));
  return roundMoney(payment);
}

export function calculateQuotePricing(input: PricingInput): PricingResult {
  const systemPrice = calculateSystemPrice(input.systemSizeKw);
  if (input.downPayment >= systemPrice) {
    throw new InvalidDownPaymentError();
  }

  const principal = roundMoney(systemPrice - input.downPayment);
  const riskBand = determineRiskBand(
    input.monthlyConsumptionKwh,
    input.systemSizeKw,
  );
  const apr = BASE_APR_BY_RISK_BAND[riskBand];

  const offers: QuoteOffer[] = TERM_YEARS.map((termYears) => ({
    termYears,
    apr,
    principalUsed: principal,
    monthlyPayment: calculateMonthlyPayment(principal, apr, termYears),
  }));

  return {
    currency: QUOTE_CURRENCY,
    systemPrice,
    principal,
    riskBand,
    apr,
    offers,
  };
}
