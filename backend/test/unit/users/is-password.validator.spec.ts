import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { IsPassword } from '../../../src/users/contracts/is-password.validator.js';
import {
  isPassword,
  PASSWORD_MAX_BYTES,
  PASSWORD_MIN_LENGTH,
  PASSWORD_POLICY_MESSAGE,
} from '../../../src/users/domain/password-policy.js';

class TestPasswordDto {
  @IsPassword()
  password!: string;
}

async function validatePassword(password: unknown) {
  const dto = plainToInstance(TestPasswordDto, { password });
  return validate(dto);
}

describe('isPassword', () => {
  it('accepts a password at the minimum length', () => {
    expect(isPassword('a'.repeat(PASSWORD_MIN_LENGTH))).toBe(true);
  });

  it('rejects a password shorter than the minimum', () => {
    expect(isPassword('a'.repeat(PASSWORD_MIN_LENGTH - 1))).toBe(false);
  });

  it('accepts a password at 72 bytes and rejects one byte over', () => {
    const twoByteChar = 'é';
    const atLimit = twoByteChar.repeat(PASSWORD_MAX_BYTES / 2);
    expect(Buffer.byteLength(atLimit, 'utf8')).toBe(PASSWORD_MAX_BYTES);
    expect(isPassword(atLimit)).toBe(true);

    const overLimit = `${atLimit}a`;
    expect(Buffer.byteLength(overLimit, 'utf8')).toBe(PASSWORD_MAX_BYTES + 1);
    expect(isPassword(overLimit)).toBe(false);
  });

  it('rejects non-string values', () => {
    expect(isPassword(undefined)).toBe(false);
    expect(isPassword(123456789012)).toBe(false);
  });
});

describe('@IsPassword', () => {
  it('accepts a valid password', async () => {
    await expect(
      validatePassword('CorrectHorseBatteryStaple'),
    ).resolves.toEqual([]);
  });

  it('rejects an invalid password with the policy message', async () => {
    const errors = await validatePassword('short');

    expect(errors).toHaveLength(1);
    expect(errors[0]?.constraints?.isPassword).toBe(PASSWORD_POLICY_MESSAGE);
  });

  it('rejects a password over 72 bytes', async () => {
    const errors = await validatePassword('é'.repeat(37));

    expect(errors).toHaveLength(1);
  });
});
