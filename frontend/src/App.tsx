import { useEffect, useState, type FormEvent } from 'react';
import {
  ApiError,
  changePassword,
  createNote,
  getAccessToken,
  getCurrentUser,
  getNotes,
  login,
  setAccessToken,
} from './api';
import type { Note, User } from './types/api';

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

function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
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
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ErrorState | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!username.trim() || !password) {
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const result = await login({
        username: username.trim(),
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
              <label className="form-label" htmlFor="username">
                Username
              </label>
              <input
                autoComplete="username"
                autoFocus
                className="form-control"
                disabled={submitting}
                id="username"
                maxLength={50}
                onChange={(event) => setUsername(event.target.value)}
                value={username}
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
              disabled={submitting || !username.trim() || !password}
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
        {user.username}, you must change your password before continuing.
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

function NotesPage({
  user,
  onLogout,
  onUnauthorized,
}: {
  user: User;
  onLogout: () => void;
  onUnauthorized: () => void;
}) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ErrorState | null>(null);

  useEffect(() => {
    let active = true;

    getNotes()
      .then((loadedNotes) => {
        if (active) {
          setNotes(loadedNotes);
        }
      })
      .catch((loadError: unknown) => {
        if (!active) {
          return;
        }
        if (isUnauthorized(loadError)) {
          onUnauthorized();
          return;
        }
        setError(toErrorState(loadError, 'Failed to load notes'));
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [onUnauthorized]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = text.trim();

    if (!value) {
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const note = await createNote({ text: value });
      setNotes((current) => [note, ...current]);
      setText('');
    } catch (createError: unknown) {
      if (isUnauthorized(createError)) {
        onUnauthorized();
        return;
      }
      setError(toErrorState(createError, 'Failed to create note'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="container py-5" style={{ maxWidth: '720px' }}>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1 className="h3 mb-0">Notes</h1>
        <div className="d-flex align-items-center gap-3">
          <span className="text-muted small">{user.username}</span>
          <button
            className="btn btn-outline-secondary btn-sm"
            onClick={onLogout}
            type="button"
          >
            Log out
          </button>
        </div>
      </div>

      <div className="card mb-4 shadow-sm">
        <div className="card-body">
          <form className="d-flex gap-2" onSubmit={handleSubmit}>
            <input
              className="form-control"
              disabled={submitting}
              maxLength={500}
              onChange={(event) => setText(event.target.value)}
              placeholder="Write a note..."
              value={text}
            />
            <button
              className="btn btn-primary"
              disabled={submitting || !text.trim()}
              type="submit"
            >
              {submitting ? 'Adding...' : 'Add'}
            </button>
          </form>
        </div>
      </div>

      {error && <ErrorAlert error={error} />}

      {loading ? (
        <p className="text-muted">Loading notes...</p>
      ) : notes.length === 0 ? (
        <p className="text-muted">No notes yet. Add the first one above.</p>
      ) : (
        <ul className="list-group">
          {notes.map((note) => (
            <li
              className="list-group-item d-flex justify-content-between align-items-start gap-3"
              key={note.id}
            >
              <span>{note.text}</span>
              <small className="text-muted text-nowrap">
                {new Date(note.createdAt).toLocaleString()}
              </small>
            </li>
          ))}
        </ul>
      )}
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

  return (
    <NotesPage
      user={user}
      onLogout={handleLogout}
      onUnauthorized={handleLogout}
    />
  );
}

export default App;
