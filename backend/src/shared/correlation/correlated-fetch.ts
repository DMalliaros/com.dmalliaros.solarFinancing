import {
  CORRELATION_ID_HEADER,
  generateCorrelationId,
} from './correlation.contract.js';
import { getCorrelationId } from './correlation.context.js';

/**
 * The template's outbound HTTP convention.
 *
 * Forces the correlation header from the current request context, replacing
 * any caller-supplied value, so a downstream call can never silently break the
 * chain. Outside a request (startup code, queue consumers, cron jobs) it mints
 * a fresh root ID and starts a new chain.
 *
 * Deliberately does not log: call sites own their outbound log lines.
 */
export async function correlatedFetch(
  input: string | URL | Request,
  init?: RequestInit,
): Promise<Response> {
  const headers = new Headers(init?.headers);
  headers.set(
    CORRELATION_ID_HEADER,
    getCorrelationId() ?? generateCorrelationId(),
  );

  return fetch(input, { ...init, headers });
}
