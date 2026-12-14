export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_BYTES = 72;

export const PASSWORD_POLICY_MESSAGE = `Password must be at least ${PASSWORD_MIN_LENGTH} characters and at most ${PASSWORD_MAX_BYTES} UTF-8 bytes`;

export function isPassword(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }

  if (Array.from(value).length < PASSWORD_MIN_LENGTH) {
    return false;
  }

  return Buffer.byteLength(value, 'utf8') <= PASSWORD_MAX_BYTES;
}
