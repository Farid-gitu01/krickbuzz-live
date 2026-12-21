import { Lock, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { Card, Skeleton } from '../ui/index.js';

export function RequireAdmin({ children }) {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <Card className="space-y-3">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-24 w-full" />
      </Card>
    );
  }

  if (!isAuthenticated) {
    return (
      <Card className="mx-auto max-w-lg py-10 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ECE9FD] text-indigo-royal">
          <Lock className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-ink">Admin Sign-In Required</h2>
        <p className="mt-1.5 text-sm text-ink-muted">
          Sign in with an administrator account to access match controls, user management, and platform telemetry.
        </p>
        <div className="mt-5">
          <Link
            to="/profile"
            className="inline-flex items-center rounded-full bg-indigo-royal px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-royal/90"
          >
            Go to Sign In
          </Link>
        </div>
      </Card>
    );
  }

  if (user?.role !== 'admin') {
    return (
      <Card className="mx-auto max-w-lg py-10 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FEECEC] text-wicket">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-ink">Administrator Access Only</h2>
        <p className="mt-1.5 text-sm text-ink-muted">
          Your account role (<span className="font-semibold text-ink">{user?.role}</span>) does not have permission to open the admin console.
        </p>
        <div className="mt-5">
          <Link
            to="/"
            className="inline-flex items-center rounded-full border border-border-subtle bg-pearl px-5 py-2 text-xs font-semibold text-indigo-royal hover:border-indigo-royal/40"
          >
            Return to Home
          </Link>
        </div>
      </Card>
    );
  }

  return children;
}
