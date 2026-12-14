import { describe, expect, it } from 'vitest';
import { BcryptPasswordHasher } from '../../../src/shared/password/bcrypt-password-hasher.js';
import { createTestConfiguration } from '../../support/configuration.js';

function createHasher(): BcryptPasswordHasher {
  return new BcryptPasswordHasher(
    createTestConfiguration('postgres://solar_financing:solar_financing@localhost:5432/solar_financing'),
  );
}

describe('BcryptPasswordHasher', () => {
  it('hashes with the configured cost and verifies the plaintext', async () => {
    const hasher = createHasher();
    const plaintext = 'CorrectHorseBatteryStaple';

    const hash = await hasher.hash(plaintext);

    expect(hash).not.toBe(plaintext);
    expect(hash).toMatch(/^\$2[aby]\$04\$/);
    await expect(hasher.verify(plaintext, hash)).resolves.toBe(true);
    await expect(hasher.verify('WrongPassword123', hash)).resolves.toBe(false);
  });

  it('produces a different salt for the same plaintext', async () => {
    const hasher = createHasher();
    const plaintext = 'CorrectHorseBatteryStaple';

    const first = await hasher.hash(plaintext);
    const second = await hasher.hash(plaintext);

    expect(first).not.toBe(second);
    await expect(hasher.verify(plaintext, first)).resolves.toBe(true);
    await expect(hasher.verify(plaintext, second)).resolves.toBe(true);
  });

  it('uses the rounds from the injected configuration', async () => {
    const config = createTestConfiguration(
      'postgres://solar_financing:solar_financing@localhost:5432/solar_financing',
    );
    config.auth.bcryptRounds = 5;

    const hash = await new BcryptPasswordHasher(config).hash('password-value');

    expect(hash).toMatch(/^\$2[aby]\$05\$/);
  });
});
