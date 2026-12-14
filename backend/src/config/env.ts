export const DEFAULT_DATABASE_URL =
  'postgres://solar_financing:solar_financing@localhost:5432/solar_financing';

function readOptionalString(
  env: NodeJS.ProcessEnv,
  key: string,
): string | undefined {
  const value = env[key]?.trim();
  return value ? value : undefined;
}

export function readNodeEnv(env: NodeJS.ProcessEnv): string {
  return readOptionalString(env, 'NODE_ENV')?.toLowerCase() ?? 'development';
}

export function readPort(env: NodeJS.ProcessEnv, fallback = 4000): number {
  const raw = readOptionalString(env, 'PORT');
  if (raw === undefined) {
    return fallback;
  }

  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `PORT must be an integer between 1 and 65535, got "${raw}".`,
    );
  }
  return port;
}

export function readBoolean(
  env: NodeJS.ProcessEnv,
  key: string,
  fallback: boolean,
): boolean {
  const raw = readOptionalString(env, key)?.toLowerCase();
  if (raw === undefined) {
    return fallback;
  }
  if (raw === 'true') {
    return true;
  }
  if (raw === 'false') {
    return false;
  }
  throw new Error(`${key} must be "true" or "false", got "${raw}".`);
}

export function readCorsOrigins(env: NodeJS.ProcessEnv): string[] {
  const raw = readOptionalString(env, 'CORS_ORIGIN');
  if (raw === undefined) {
    return [];
  }
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function readLogLevel(env: NodeJS.ProcessEnv, fallback: string): string {
  return readOptionalString(env, 'LOG_LEVEL') ?? fallback;
}

export function readDatabaseUrl(env: NodeJS.ProcessEnv): string {
  return readOptionalString(env, 'DATABASE_URL') ?? DEFAULT_DATABASE_URL;
}

export function requireSecret(
  env: NodeJS.ProcessEnv,
  key: string,
  minLength: number,
): string {
  const value = readOptionalString(env, key);
  if (value === undefined) {
    throw new Error(`${key} must be set.`);
  }
  if (value.length < minLength) {
    throw new Error(`${key} must be at least ${minLength} characters.`);
  }
  return value;
}
