import { describe, expect, it } from 'vitest';
import {
  BASE_APR_BY_RISK_BAND,
  calculateMonthlyPayment,
  calculateQuotePricing,
  calculateSystemPrice,
  determineRiskBand,
} from '../../../src/quotes/domain/pricing.js';
import { createQuote } from '../../../src/quotes/domain/quote.js';
import { InvalidDownPaymentError } from '../../../src/quotes/domain/quote-errors.js';

describe('quote pricing', () => {
  it('calculates the system price at 1200 EUR per kW rounded to cents', () => {
    expect(calculateSystemPrice(5)).toBe(6000);
    expect(calculateSystemPrice(5.333)).toBe(6399.6);
  });

  it('assigns risk band A only when consumption >= 400 and size <= 6', () => {
    expect(determineRiskBand(400, 6)).toBe('A');
    expect(determineRiskBand(500, 5)).toBe('A');

    // Fails the size condition, but still qualifies for B by consumption.
    expect(determineRiskBand(400, 6.5)).toBe('B');
    expect(determineRiskBand(500, 10)).toBe('B');
  });

  it('assigns risk band B for consumption >= 250 and C otherwise', () => {
    expect(determineRiskBand(399, 5)).toBe('B');
    expect(determineRiskBand(250, 5)).toBe('B');
    expect(determineRiskBand(250, 12)).toBe('B');
    expect(determineRiskBand(249, 5)).toBe('C');
    expect(determineRiskBand(0, 5)).toBe('C');
  });

  it('maps risk bands to base APRs', () => {
    expect(BASE_APR_BY_RISK_BAND).toEqual({ A: 6.9, B: 8.9, C: 11.9 });
  });

  it('computes standard amortization monthly payments rounded to cents', () => {
    expect(calculateMonthlyPayment(5000, 6.9, 5)).toBe(98.77);
    expect(calculateMonthlyPayment(5000, 6.9, 10)).toBe(57.8);
    expect(calculateMonthlyPayment(5000, 6.9, 15)).toBe(44.66);
    expect(calculateMonthlyPayment(3900, 8.9, 5)).toBe(80.77);
    expect(calculateMonthlyPayment(1000, 0, 5)).toBe(16.67);
    expect(calculateMonthlyPayment(0, 6.9, 5)).toBe(0);
  });

  it('builds the full pricing result with three offers for the worked example', () => {
    expect(
      calculateQuotePricing({
        monthlyConsumptionKwh: 500,
        systemSizeKw: 5,
        downPayment: 1000,
      }),
    ).toEqual({
      currency: 'EUR',
      systemPrice: 6000,
      principal: 5000,
      riskBand: 'A',
      apr: 6.9,
      offers: [
        {
          termYears: 5,
          apr: 6.9,
          principalUsed: 5000,
          monthlyPayment: 98.77,
        },
        {
          termYears: 10,
          apr: 6.9,
          principalUsed: 5000,
          monthlyPayment: 57.8,
        },
        {
          termYears: 15,
          apr: 6.9,
          principalUsed: 5000,
          monthlyPayment: 44.66,
        },
      ],
    });
  });

  it('uses band B/C APRs and rounds the principal to cents', () => {
    const result = calculateQuotePricing({
      monthlyConsumptionKwh: 250,
      systemSizeKw: 8.333,
      downPayment: 500.25,
    });

    // systemPrice = round(8.333 * 1200) = 9999.6
    expect(result.systemPrice).toBe(9999.6);
    expect(result.principal).toBe(9499.35);
    expect(result.riskBand).toBe('B');
    expect(result.apr).toBe(8.9);
    expect(result.offers.every((offer) => offer.apr === 8.9)).toBe(true);
    expect(
      result.offers.every((offer) => offer.principalUsed === 9499.35),
    ).toBe(true);

    const lowUsage = calculateQuotePricing({
      monthlyConsumptionKwh: 100,
      systemSizeKw: 4,
      downPayment: 0,
    });
    expect(lowUsage.riskBand).toBe('C');
    expect(lowUsage.apr).toBe(11.9);
  });

  it('rejects a down payment equal to or greater than the system price', () => {
    for (const downPayment of [6000, 6001]) {
      expect(() =>
        calculateQuotePricing({
          monthlyConsumptionKwh: 500,
          systemSizeKw: 5,
          downPayment,
        }),
      ).toThrow(InvalidDownPaymentError);
    }
  });

  it('creates a quote with a generated id, EUR currency, and defaulted down payment', () => {
    const now = new Date('2026-12-14T10:00:00.000Z');
    const quote = createQuote(
      '00000000-0000-4000-8000-000000000001',
      {
        address: '12 Solar Street, Athens',
        monthlyConsumptionKwh: 450,
        systemSizeKw: 4,
      },
      { expirationDays: 7, now },
    );

    expect(quote.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(quote.ownerId).toBe('00000000-0000-4000-8000-000000000001');
    expect(quote.address).toBe('12 Solar Street, Athens');
    expect(quote.downPayment).toBe(0);
    expect(quote.currency).toBe('EUR');
    expect(quote.systemPrice).toBe(4800);
    expect(quote.principal).toBe(4800);
    expect(quote.riskBand).toBe('A');
    expect(quote.createdAt).toBe(now);
    expect(quote.expiresAt).toEqual(new Date('2026-12-21T10:00:00.000Z'));
    expect(quote.offers).toHaveLength(3);
  });
});
