import { ApiError } from '../api';

export interface ErrorState {
  message: string;
  correlationId?: string;
}

export function toErrorState(error: unknown, fallback: string): ErrorState {
  if (error instanceof ApiError) {
    return { message: error.message, correlationId: error.correlationId };
  }

  return { message: error instanceof Error ? error.message : fallback };
}
