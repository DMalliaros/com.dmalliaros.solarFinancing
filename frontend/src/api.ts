import type {
  AdminQuoteListResponse,
  ChangePasswordInput,
  CreateQuoteInput,
  LoginInput,
  LoginResponse,
  Quote,
  QuoteListResponse,
  RegisterInput,
  User,
} from './types/api';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';
const CORRELATION_ID_HEADER = 'X-Correlation-ID';
const TOKEN_STORAGE_KEY = 'auth.accessToken';

export class ApiError extends Error {
  readonly status: number;
  readonly correlationId?: string;

  constructor(message: string, status: number, correlationId?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.correlationId = correlationId;
  }
}

let accessToken: string | null = readStoredToken();

function readStoredToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Storage unavailable (private mode); keep the token in memory only.
  }
}

function generateCorrelationId(): string {
  return crypto.randomUUID();
}

function extractErrorMessage(body: unknown, status: number): string {
  if (body && typeof body === 'object' && 'message' in body) {
    const message = (body as { message?: unknown }).message;
    if (typeof message === 'string' && message) {
      return message;
    }
    if (Array.isArray(message) && message.length > 0) {
      return message.join('; ');
    }
  }
  return `Request failed with status ${status}`;
}

async function request<T>(
  path: string,
  init?: RequestInit,
  correlationId: string = generateCorrelationId(),
): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set('Content-Type', 'application/json');
  headers.set(CORRELATION_ID_HEADER, correlationId);
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  });

  if (!response.ok) {
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      // Non-JSON error response; fall back to the status message.
    }
    throw new ApiError(
      extractErrorMessage(body, response.status),
      response.status,
      response.headers.get(CORRELATION_ID_HEADER) ?? correlationId,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export function login(input: LoginInput): Promise<LoginResponse> {
  return request<LoginResponse>('/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function register(input: RegisterInput): Promise<LoginResponse> {
  return request<LoginResponse>('/v1/users', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function getCurrentUser(): Promise<User> {
  return request<User>('/v1/users/me');
}

export function changePassword(input: ChangePasswordInput): Promise<void> {
  return request<void>('/v1/users/me/password', {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export function createQuote(input: CreateQuoteInput): Promise<Quote> {
  return request<Quote>('/v1/quotes', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function listQuotes(): Promise<QuoteListResponse> {
  return request<QuoteListResponse>('/v1/quotes');
}

export function listAdminQuotes(
  search?: string,
): Promise<AdminQuoteListResponse> {
  const trimmed = search?.trim();
  const query = trimmed ? `?search=${encodeURIComponent(trimmed)}` : '';
  return request<AdminQuoteListResponse>(`/v1/quotes/admin${query}`);
}

export function getQuote(id: string): Promise<Quote> {
  return request<Quote>(`/v1/quotes/${encodeURIComponent(id)}`);
}
