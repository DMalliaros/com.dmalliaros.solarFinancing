import { useState } from 'react';
import type { User } from '../types/api';
import { LoginForm } from './LoginForm';
import { RegisterForm } from './RegisterForm';

export function AuthScreen({
  notice,
  onLoggedIn,
}: {
  notice?: string | null;
  onLoggedIn: (user: User) => void;
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const isRegister = mode === 'register';

  return (
    <main className="container py-5" style={{ maxWidth: '420px' }}>
      <h1 className="h3 mb-4">{isRegister ? 'Create account' : 'Log in'}</h1>

      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="card shadow-sm">
        {isRegister ? (
          <RegisterForm
            onLoggedIn={onLoggedIn}
            onSwitchToLogin={() => setMode('login')}
          />
        ) : (
          <LoginForm
            onLoggedIn={onLoggedIn}
            onSwitchToRegister={() => setMode('register')}
          />
        )}
      </div>
    </main>
  );
}
