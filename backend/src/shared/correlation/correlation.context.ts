import { AsyncLocalStorage } from 'node:async_hooks';

interface CorrelationStore {
  correlationId: string;
}

const storage = new AsyncLocalStorage<CorrelationStore>();

/**
 * Runs `callback` inside a request-scoped correlation context.
 *
 * The store is inherited by promises, timers, and I/O started within the
 * callback. It is intentionally not propagated to worker threads, queue
 * consumers, or EventEmitter callbacks registered outside the request.
 */
export function runWithCorrelation<T>(
  correlationId: string,
  callback: () => T,
): T {
  return storage.run({ correlationId }, callback);
}

export function getCorrelationId(): string | undefined {
  return storage.getStore()?.correlationId;
}
