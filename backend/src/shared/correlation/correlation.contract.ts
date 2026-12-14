import { randomUUID } from 'node:crypto';

export const CORRELATION_ID_HEADER = 'X-Correlation-ID';

export const CORRELATION_ID_LENGTH = 36;

/**
 * RFC 4122 UUID, versions 1-8, variant 10xx.
 *
 * Generated IDs are v4, but inbound values may legitimately be other versions
 * (for example v7 from a newer upstream system), so any well-formed UUID is
 * honored.
 */
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export type CorrelationIdRejection =
  'duplicate' | 'invalid-length' | 'invalid-format';

export interface CorrelationIdResolution {
  correlationId: string;
  rejection?: CorrelationIdRejection;
}

export function generateCorrelationId(): string {
  return randomUUID();
}

export function normalizeCorrelationId(value: string): string | undefined {
  const normalized = value.trim().toLowerCase();
  return UUID_PATTERN.test(normalized) ? normalized : undefined;
}

/**
 * Resolves the effective correlation ID for an inbound request.
 *
 * A valid client value is honored (normalized to lowercase). Anything missing
 * or malformed is replaced with a fresh UUID; the caller is told why so it can
 * log a warning without ever recording the rejected raw value.
 */
export function resolveCorrelationId(
  raw: string | string[] | undefined,
): CorrelationIdResolution {
  if (raw === undefined) {
    return { correlationId: generateCorrelationId() };
  }

  // Node joins duplicate custom headers with ", " and exposes them as an array
  // for a handful of names; either shape contains a comma once duplicated.
  const value = Array.isArray(raw) ? raw.join(',') : raw;
  if (value.includes(',')) {
    return { correlationId: generateCorrelationId(), rejection: 'duplicate' };
  }

  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return { correlationId: generateCorrelationId() };
  }
  if (trimmed.length !== CORRELATION_ID_LENGTH) {
    return {
      correlationId: generateCorrelationId(),
      rejection: 'invalid-length',
    };
  }

  const normalized = normalizeCorrelationId(trimmed);
  if (normalized === undefined) {
    return {
      correlationId: generateCorrelationId(),
      rejection: 'invalid-format',
    };
  }

  return { correlationId: normalized };
}
