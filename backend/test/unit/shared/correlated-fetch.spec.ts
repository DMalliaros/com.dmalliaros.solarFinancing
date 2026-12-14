import { afterEach, describe, expect, it, vi } from 'vitest';
import { runWithCorrelation } from '../../../src/shared/correlation/correlation.context.js';
import { correlatedFetch } from '../../../src/shared/correlation/correlated-fetch.js';

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function stubFetch() {
  const fetchMock = vi
    .fn()
    .mockResolvedValue(new Response('{}', { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function headersOf(fetchMock: ReturnType<typeof stubFetch>): Headers {
  const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
  return new Headers(init?.headers);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('correlatedFetch', () => {
  it('sets the header from the current request context', async () => {
    const fetchMock = stubFetch();

    await runWithCorrelation('context-id', () =>
      correlatedFetch('https://example.test/resource'),
    );

    expect(headersOf(fetchMock).get('X-Correlation-ID')).toBe('context-id');
  });

  it('overrides a caller-supplied correlation header', async () => {
    const fetchMock = stubFetch();

    await runWithCorrelation('context-id', () =>
      correlatedFetch('https://example.test/resource', {
        headers: { 'X-Correlation-ID': 'caller-value' },
      }),
    );

    expect(headersOf(fetchMock).get('X-Correlation-ID')).toBe('context-id');
  });

  it('mints a root ID when there is no request context', async () => {
    const fetchMock = stubFetch();

    await correlatedFetch('https://example.test/resource');

    expect(headersOf(fetchMock).get('X-Correlation-ID')).toMatch(UUID_V4);
  });

  it('preserves the rest of the request init', async () => {
    const fetchMock = stubFetch();

    await runWithCorrelation('context-id', () =>
      correlatedFetch('https://example.test/resource', {
        method: 'POST',
        body: 'payload',
      }),
    );

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe('POST');
    expect(init.body).toBe('payload');
  });
});
