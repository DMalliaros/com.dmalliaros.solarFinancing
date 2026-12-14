import { describe, expect, it } from 'vitest';
import {
  generateCorrelationId,
  normalizeCorrelationId,
  resolveCorrelationId,
} from '../../../src/shared/correlation/correlation.contract.js';

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const VALID_ID = '3f0f4c2a-7b1d-4f3e-9a8b-1c2d3e4f5a6b';

describe('correlation contract', () => {
  it('generates a lowercase UUID v4', () => {
    expect(generateCorrelationId()).toMatch(UUID_V4);
  });

  it('normalizes a valid UUID to lowercase and trims it', () => {
    expect(normalizeCorrelationId(`  ${VALID_ID.toUpperCase()}  `)).toBe(
      VALID_ID,
    );
  });

  it('rejects a value that is not a UUID', () => {
    expect(normalizeCorrelationId('not-a-uuid')).toBeUndefined();
  });

  it('generates an ID when the header is missing', () => {
    const resolution = resolveCorrelationId(undefined);

    expect(resolution.correlationId).toMatch(UUID_V4);
    expect(resolution.rejection).toBeUndefined();
  });

  it('honors a valid UUID and normalizes its case', () => {
    const resolution = resolveCorrelationId(VALID_ID.toUpperCase());

    expect(resolution).toEqual({ correlationId: VALID_ID });
  });

  it('treats an empty header as missing', () => {
    const resolution = resolveCorrelationId('');

    expect(resolution.correlationId).toMatch(UUID_V4);
    expect(resolution.rejection).toBeUndefined();
  });

  it('replaces a value with the wrong length', () => {
    const resolution = resolveCorrelationId('abc');

    expect(resolution.correlationId).toMatch(UUID_V4);
    expect(resolution.correlationId).not.toBe('abc');
    expect(resolution.rejection).toBe('invalid-length');
  });

  it('replaces a well-sized but malformed value', () => {
    const resolution = resolveCorrelationId(
      'zzzzzzzz-zzzz-zzzz-zzzz-zzzzzzzzzzzz',
    );

    expect(resolution.correlationId).toMatch(UUID_V4);
    expect(resolution.rejection).toBe('invalid-format');
  });

  it('replaces duplicated headers', () => {
    const resolution = resolveCorrelationId([VALID_ID, VALID_ID]);

    expect(resolution.correlationId).toMatch(UUID_V4);
    expect(resolution.correlationId).not.toBe(VALID_ID);
    expect(resolution.rejection).toBe('duplicate');
  });

  it('replaces comma-joined duplicated headers', () => {
    const resolution = resolveCorrelationId(`${VALID_ID},${VALID_ID}`);

    expect(resolution.rejection).toBe('duplicate');
  });
});
