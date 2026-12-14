import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { LoginRequest } from '../../../src/auth/contracts/login.request.js';
import { PASSWORD_MAX_BYTES } from '../../../src/users/domain/password-policy.js';
import { ChangePasswordRequest } from '../../../src/users/contracts/change-password.request.js';

async function validateLogin(password: string) {
  return validate(
    plainToInstance(LoginRequest, { email: 'alice@example.com', password }),
  );
}

async function validateChangePassword(currentPassword: string) {
  return validate(
    plainToInstance(ChangePasswordRequest, {
      currentPassword,
      newPassword: 'CorrectHorseBatteryStaple',
    }),
  );
}

describe('password verification byte limits', () => {
  const atLimit = 'a'.repeat(PASSWORD_MAX_BYTES);
  const overLimit = `${atLimit}x`;

  it('accepts login passwords up to 72 UTF-8 bytes', async () => {
    await expect(validateLogin(atLimit)).resolves.toEqual([]);
    await expect(validateLogin('short')).resolves.toEqual([]);
  });

  it('rejects login passwords over 72 UTF-8 bytes', async () => {
    const errors = await validateLogin(overLimit);
    expect(errors).toHaveLength(1);
    expect(errors[0]?.constraints?.maxUtf8Bytes).toBeDefined();
  });

  it('rejects multi-byte login passwords over 72 UTF-8 bytes', async () => {
    const errors = await validateLogin('é'.repeat(PASSWORD_MAX_BYTES / 2 + 1));
    expect(errors).toHaveLength(1);
  });

  it('accepts current passwords up to 72 UTF-8 bytes', async () => {
    await expect(validateChangePassword(atLimit)).resolves.toEqual([]);
    await expect(validateChangePassword('short')).resolves.toEqual([]);
  });

  it('rejects current passwords over 72 UTF-8 bytes', async () => {
    const errors = await validateChangePassword(overLimit);
    expect(errors).toHaveLength(1);
    expect(errors[0]?.constraints?.maxUtf8Bytes).toBeDefined();
  });
});
