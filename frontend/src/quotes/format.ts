import type { RiskBand } from '../types/api';

const moneyFormatters = new Map<string, Intl.NumberFormat>();

export function formatMoney(value: number, currency: string): string {
  let formatter = moneyFormatters.get(currency);
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
    });
    moneyFormatters.set(currency, formatter);
  }
  return formatter.format(value);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 }).format(
    value,
  );
}

export function formatApr(apr: number): string {
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(apr)}%`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function isExpired(iso: string): boolean {
  const timestamp = new Date(iso).getTime();
  return !Number.isNaN(timestamp) && timestamp < Date.now();
}

export function riskBandClass(riskBand: RiskBand): string {
  switch (riskBand) {
    case 'A':
      return 'text-bg-success';
    case 'B':
      return 'text-bg-warning';
    case 'C':
      return 'text-bg-danger';
  }
}
