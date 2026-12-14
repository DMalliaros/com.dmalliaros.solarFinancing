import { useState, type FormEvent } from 'react';
import { register, setAccessToken } from '../api';
import type { User } from '../types/api';
import { ErrorAlert } from './ErrorAlert';
import { toErrorState, type ErrorState } from './errors';

export function RegisterForm({
  onLoggedIn,
  onSwitchToLogin,
}: {
  onLoggedIn: (user: User) => void;
  onSwitchToLogin: () => void;
}) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ErrorState | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!fullName.trim() || !email.trim() || !password || !confirmPassword) {
      return;
    }
    if (password !== confirmPassword) {
      setError({ message: 'Password and confirmation do not match' });
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const result = await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      });
      setAccessToken(result.accessToken);
      onLoggedIn(result.user);
    } catch (registerError: unknown) {
      setError(toErrorState(registerError, 'Failed to create account'));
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
            <label className="form-label" htmlFor="full-name">
              Full name
            </label>
            <input
              autoComplete="name"
              autoFocus
              className="form-control"
              disabled={submitting}
              id="full-name"
              maxLength={100}
              onChange={(event) => setFullName(event.target.value)}
              type="text"
              value={fullName}
            />
          </div>
          <div className="mb-3">
            <label className="form-label" htmlFor="email">
              Email
            </label>
            <input
              autoComplete="email"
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
              autoComplete="new-password"
              className="form-control"
              disabled={submitting}
              id="password"
              minLength={12}
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              value={password}
            />
            <div className="form-text">At least 12 characters.</div>
          </div>
          <div className="mb-3">
            <label className="form-label" htmlFor="confirm-password">
              Confirm password
            </label>
            <input
              autoComplete="new-password"
              className="form-control"
              disabled={submitting}
              id="confirm-password"
              onChange={(event) => setConfirmPassword(event.target.value)}
              type="password"
              value={confirmPassword}
            />
          </div>
          <button
            className="btn btn-primary w-100"
            disabled={
              submitting ||
              !fullName.trim() ||
              !email.trim() ||
              !password ||
              !confirmPassword
            }
            type="submit"
          >
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>
      </div>
      <div className="card-footer text-center">
        <button
          className="btn btn-link btn-sm"
          disabled={submitting}
          onClick={onSwitchToLogin}
          type="button"
        >
          Already have an account? Log in
        </button>
      </div>
    </>
  );
}
