import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Route, Routes } from 'react-router-dom';
import {
  changePassword,
  getAccessToken,
  getCurrentUser,
  setAccessToken,
} from './api';
import { AuthScreen } from './auth/AuthScreen';
import { ErrorAlert } from './auth/ErrorAlert';
import { toErrorState, type ErrorState } from './auth/errors';
import { AdminQuotesPage } from './quotes/AdminQuotesPage';
import { QuoteDetailPage } from './quotes/QuoteDetailPage';
import { QuoteFormPage } from './quotes/QuoteFormPage';
import { QuotesListPage } from './quotes/QuotesListPage';
import type { User } from './types/api';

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

function NotFoundPage() {
  return (
    <main className="container py-4" style={{ maxWidth: '720px' }}>
      <h1 className="h3">Page not found</h1>
      <p className="text-muted">The page you requested does not exist.</p>
      <Link className="btn btn-primary" to="/">
        Get a quote
      </Link>
    </main>
  );
}

function AppLayout({ user, onLogout }: { user: User; onLogout: () => void }) {
  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `nav-link px-0${isActive ? ' active fw-semibold' : ''}`;

  return (
    <>
      <header className="bg-white border-bottom">
        <nav
          aria-label="Main navigation"
          className="container py-3"
          style={{ maxWidth: '960px' }}
        >
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
            <div className="d-flex flex-wrap align-items-center gap-3">
              <span className="navbar-brand mb-0 fs-5">Solar Financing</span>
              <NavLink className={navLinkClass} end to="/">
                New quote
              </NavLink>
              <NavLink className={navLinkClass} to="/quotes">
                My quotes
              </NavLink>
              {user.role === 'admin' && (
                <NavLink className={navLinkClass} to="/admin/quotes">
                  All quotes
                </NavLink>
              )}
            </div>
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
        </nav>
      </header>

      <Routes>
        <Route element={<QuoteFormPage user={user} />} path="/" />
        <Route element={<QuotesListPage />} path="/quotes" />
        <Route element={<QuoteDetailPage />} path="/quotes/:id" />
        {user.role === 'admin' && (
          <>
            <Route element={<AdminQuotesPage />} path="/admin/quotes" />
            <Route
              element={<QuoteDetailPage admin />}
              path="/admin/quotes/:id"
            />
          </>
        )}
        <Route element={<NotFoundPage />} path="*" />
      </Routes>
    </>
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
    return <AuthScreen notice={notice} onLoggedIn={handleLoggedIn} />;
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

  return <AppLayout user={user} onLogout={handleLogout} />;
}

export default App;
