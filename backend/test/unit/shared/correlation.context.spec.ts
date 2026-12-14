import { describe, expect, it } from 'vitest';
import {
  getCorrelationId,
  runWithCorrelation,
} from '../../../src/shared/correlation/correlation.context.js';

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

describe('correlation context', () => {
  it('returns undefined outside a request context', () => {
    expect(getCorrelationId()).toBeUndefined();
  });

  it('exposes the ID inside the run scope', () => {
    const observed = runWithCorrelation('context-id', () => getCorrelationId());

    expect(observed).toBe('context-id');
    expect(getCorrelationId()).toBeUndefined();
  });

  it('survives await boundaries', async () => {
    await runWithCorrelation('async-id', async () => {
      await Promise.resolve();
      await delay(1);

      expect(getCorrelationId()).toBe('async-id');
    });
  });

  it('isolates concurrent contexts', async () => {
    const results = await Promise.all([
      runWithCorrelation('first', async () => {
        await delay(10);
        return getCorrelationId();
      }),
      runWithCorrelation('second', async () => {
        await delay(1);
        return getCorrelationId();
      }),
    ]);

    expect(results).toEqual(['first', 'second']);
  });
});
