import { useState } from 'react';
import { LogIn, LogOut, Shield, ShieldCheck, User, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Avatar, Badge, Button, Card, SectionHeader } from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { loginWithPassword, signupFanAccount } from '../services/predictionService.js';

export function ProfilePage() {
  const { user, isAuthenticated, setSession, clearSession } = useAuth();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res =
        mode === 'login'
          ? await loginWithPassword({ email, password })
          : await signupFanAccount({ name, email, password });
      setSession({ token: res.token, user: res.user });
      setPassword('');
    } catch (err) {
      setError(err?.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <Card>
        <SectionHeader
          title="Fan Profile"
          subtitle="Account identity and Bearer JWT session"
          icon={User}
          actionSlot={
            <Badge variant={isAuthenticated ? 'success' : 'neutral'}>
              {isAuthenticated ? 'Signed In' : 'Guest Session'}
            </Badge>
          }
        />
      </Card>

      {isAuthenticated ? (
        <Card className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <Avatar name={user?.name || 'Fan'} size="lg" />
            <div>
              <h3 className="text-base font-bold text-ink">{user?.name}</h3>
              <p className="text-xs text-ink-muted">{user?.email}</p>
              <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-royal">
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Role: {user?.role}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {user?.role === 'admin' ? (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 rounded-full bg-indigo-royal px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-royal/90"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Admin Console
              </Link>
            ) : null}
            <Button variant="secondary" size="sm" onClick={clearSession}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign Out
            </Button>
          </div>
        </Card>
      ) : (
        <Card className="max-w-md space-y-4">
          <div className="flex gap-2">
            <Button
              variant={mode === 'login' ? 'gradient' : 'secondary'}
              size="sm"
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              Sign In
            </Button>
            <Button
              variant={mode === 'signup' ? 'gradient' : 'secondary'}
              size="sm"
              onClick={() => {
                setMode('signup');
                setError('');
              }}
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              Fan Sign Up
            </Button>
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-wicket/30 bg-[#FFF5F5] px-3 py-2 text-xs font-medium text-wicket"
            >
              {error}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'signup' ? (
              <div>
                <label htmlFor="auth-name" className="mb-1 block text-xs font-semibold text-ink">
                  Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your display name"
                  className="h-10 w-full rounded-xl border border-border-subtle bg-pearl px-3 text-sm text-ink focus:border-indigo-royal focus:bg-white focus:outline-none"
                />
              </div>
            ) : null}

            <div>
              <label htmlFor="auth-email" className="mb-1 block text-xs font-semibold text-ink">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="fan@example.com"
                className="h-10 w-full rounded-xl border border-border-subtle bg-pearl px-3 text-sm text-ink focus:border-indigo-royal focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="mb-1 block text-xs font-semibold text-ink">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="h-10 w-full rounded-xl border border-border-subtle bg-pearl px-3 text-sm text-ink focus:border-indigo-royal focus:bg-white focus:outline-none"
              />
            </div>

            <Button type="submit" variant="gradient" size="md" className="w-full" disabled={submitting}>
              {submitting ? 'Submitting...' : mode === 'login' ? 'Sign In' : 'Create Fan Account'}
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
