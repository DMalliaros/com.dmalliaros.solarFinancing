import type { ErrorState } from './errors';

export function ErrorAlert({ error }: { error: ErrorState }) {
  return (
    <div className="alert alert-danger" role="alert">
      {error.message}
      {error.correlationId && (
        <div className="small mt-1">
          Reference: <code>{error.correlationId}</code>
        </div>
      )}
    </div>
  );
}
