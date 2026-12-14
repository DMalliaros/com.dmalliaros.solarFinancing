import { useEffect, useState, type FormEvent } from 'react';
import {
  ApiError,
  changePassword,
  getAccessToken,
  getCurrentUser,
  login,
  setAccessToken,
} from './api';
import type { User } from './types/api';

interface ErrorState {
  message: string;
  correlationId?: string;
}

function toErrorState(error: unknown, fallback: string): ErrorState {
  if (error instanceof ApiError) {
    return { message: error.message, correlationId: error.correlationId };
  }

  return { message: error instanceof Error ? error.message : fallback };
}

function ErrorAlert({ error }: { error: ErrorState }) {
  return (
    <div className="alert alert-danger">
      {error.message}
      {error.correlationId && (
        <div className="small mt-1">
          Reference: <code>{error.correlationId}</code>
        </div>
      )}
    </div>
  );
}

function LoginForm({
  notice,
  onLoggedIn,
}: {
  notice?: string | null;
  onLoggedIn: (user: User) => void;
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
      setPassword('');
      onLoggedIn(result.user);
    } catch (loginError: unknown) {
      setError(toErrorState(loginError, 'Failed to log in'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="container py-5" style={{ maxWidth: '420px' }}>
      <h1 className="h3 mb-4">Log in</h1>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <ErrorAlert error={error} />}

      <div className="card shadow-sm">
        <div className="card-body">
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
      </div>
    </main>
  );
}

function ChangePasswordForm({
  user,
  onChanged,
  onLogout,
}: {
  user: User;
  onChanged: () => void;
  onLogout: () => void;
}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ErrorState | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentPassword || !newPassword) {
      return;
    }
    if (newPassword !== confirmPassword) {
      setError({ message: 'New password and confirmation do not match' });
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await changePassword({ currentPassword, newPassword });
      setAccessToken(null);
      onChanged();
    } catch (changeError: unknown) {
      setError(toErrorState(changeError, 'Failed to change password'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="container py-5" style={{ maxWidth: '420px' }}>
      <h1 className="h3 mb-4">Change password</h1>
      <p className="text-muted">
        {user.fullName}, you must change your password before continuing.
      </p>

      {error && <ErrorAlert error={error} />}

      <div className="card shadow-sm">
        <div className="card-body">
          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <label className="form-label" htmlFor="current-password">
                Current password
              </label>
              <input
                autoComplete="current-password"
                autoFocus
                className="form-control"
                disabled={submitting}
                id="current-password"
                onChange={(event) => setCurrentPassword(event.target.value)}
                type="password"
                value={currentPassword}
              />
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="new-password">
                New password
              </label>
              <input
                autoComplete="new-password"
                className="form-control"
                disabled={submitting}
                id="new-password"
                minLength={12}
                onChange={(event) => setNewPassword(event.target.value)}
                type="password"
                value={newPassword}
              />
              <div className="form-text">At least 12 characters.</div>
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="confirm-password">
                Confirm new password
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
                !currentPassword ||
                !newPassword ||
                !confirmPassword
              }
              type="submit"
            >
              {submitting ? 'Changing...' : 'Change password'}
            </button>
          </form>
        </div>
        <div className="card-footer text-end">
          <button
            className="btn btn-link btn-sm text-muted"
            disabled={submitting}
            onClick={onLogout}
            type="button"
          >
            Log out
          </button>
        </div>
      </div>
    </main>
  );
}

function HomePage({ user, onLogout }: { user: User; onLogout: () => void }) {
  return (
    <main className="container py-5" style={{ maxWidth: '720px' }}>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1 className="h3 mb-0">Home</h1>
        <div className="d-flex align-items-center gap-3">
          <span className="text-muted small">
            {user.fullName} ({user.email})
          </span>
          <button
            className="btn btn-outline-secondary btn-sm"
            onClick={onLogout}
            type="button"
          >
            Log out
          </button>
        </div>
      </div>

      <p className="text-muted">Welcome, {user.fullName}.</p>
    </main>
  );
}

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(
    () => getAccessToken() !== null,
  );
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!getAccessToken()) {
      return;
    }

    let active = true;
    getCurrentUser()
      .then((currentUser) => {
        if (active) {
          setUser(currentUser);
        }
      })
      .catch(() => {
        if (active) {
          setAccessToken(null);
        }
      })
      .finally(() => {
        if (active) {
          setCheckingSession(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  function handleLoggedIn(loggedInUser: User) {
    setNotice(null);
    setUser(loggedInUser);
  }

  function handleLogout() {
    setAccessToken(null);
    setUser(null);
  }

  function handlePasswordChanged() {
    setUser(null);
    setNotice('Password changed. Please log in again with your new password.');
  }

  if (checkingSession) {
    return (
      <main className="container py-5" style={{ maxWidth: '420px' }}>
        <p className="text-muted">Checking session...</p>
      </main>
    );
  }

  if (!user) {
    return <LoginForm notice={notice} onLoggedIn={handleLoggedIn} />;
  }

  if (user.mustChangePassword) {
    return (
      <ChangePasswordForm
        user={user}
        onChanged={handlePasswordChanged}
        onLogout={handleLogout}
      />
    );
  }

  return <HomePage user={user} onLogout={handleLogout} />;
}

export default App;
