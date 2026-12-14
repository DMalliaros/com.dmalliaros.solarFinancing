import { useState, type FormEvent } from 'react';
import { login, setAccessToken } from '../api';
import type { User } from '../types/api';
import { ErrorAlert } from './ErrorAlert';
import { toErrorState, type ErrorState } from './errors';

export function LoginForm({
  onLoggedIn,
  onSwitchToRegister,
}: {
  onLoggedIn: (user: User) => void;
  onSwitchToRegister: () => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ErrorState | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !password) {
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const result = await login({
        email: email.trim(),
        password,
      });
      setAccessToken(result.accessToken);
      onLoggedIn(result.user);
    } catch (loginError: unknown) {
      setError(toErrorState(loginError, 'Failed to log in'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className="card-body">
        {error && <ErrorAlert error={error} />}
        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label" htmlFor="email">
              Email
            </label>
            <input
              autoComplete="email"
              autoFocus
              className="form-control"
              disabled={submitting}
              id="email"
              maxLength={254}
              onChange={(event) => setEmail(event.target.value)}
              type="email"
              value={email}
            />
          </div>
          <div className="mb-3">
            <label className="form-label" htmlFor="password">
              Password
            </label>
            <input
              autoComplete="current-password"
              className="form-control"
              disabled={submitting}
              id="password"
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              value={password}
            />
          </div>
          <button
            className="btn btn-primary w-100"
            disabled={submitting || !email.trim() || !password}
            type="submit"
          >
            {submitting ? 'Logging in...' : 'Log in'}
          </button>
        </form>
      </div>
      <div className="card-footer text-center">
        <button
          className="btn btn-link btn-sm"
          disabled={submitting}
          onClick={onSwitchToRegister}
          type="button"
        >
          Don't have an account? Create one
        </button>
      </div>
    </>
  );
}
