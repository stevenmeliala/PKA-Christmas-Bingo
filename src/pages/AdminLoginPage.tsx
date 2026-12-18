import { useId, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Shield } from 'lucide-react';
import {
  ChristmasTreeIllustration,
  FestiveBackdrop,
  SnowScallopBorder,
} from '../components/ChristmasDecor';
import { ErrorBanner } from '../components/ErrorBanner';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { usePlayerSession } from '../hooks/usePlayerSession';
import { getErrorMessage } from '../lib/errors';

export function AdminLoginPage() {
  useDocumentTitle('Admin Login');
  const navigate = useNavigate();
  const { user, isAdmin, loading, loginAdmin } = usePlayerSession();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailId = useId();
  const passwordId = useId();

  if (!loading && user && isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await loginAdmin(email.trim(), password);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-dvh">
      <FestiveBackdrop />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-8"
      >
        <div className="festive-card overflow-hidden">
          <div className="festive-hero on-dark px-6 pt-6 text-center">
            <div className="mx-auto flex items-center justify-center gap-2">
              <ChristmasTreeIllustration className="h-14 w-14" />
            </div>
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#D4A72C]/60 bg-[#0C351C]/70 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#FCE9A8]">
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Host Portal</span>
            </div>
            <h1 className="font-display mt-2 text-2xl font-extrabold tracking-tight text-[#FFFAF0]">
              Organizer Login
            </h1>
            <p className="mt-1 pb-4 text-xs text-[#FFFAF0]/85 sm:text-sm">
              Sign in with your administrator account to manage Christmas Bingo games.
            </p>
            <SnowScallopBorder className="-mx-6 w-[calc(100%+3rem)]" />
          </div>

          <div className="p-6 pt-4">
            {error ? (
              <div className="mb-4">
                <ErrorBanner message={error} />
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor={emailId} className="mb-1.5 block text-sm font-semibold">
                  Email
                </label>
                <input
                  id={emailId}
                  name="email"
                  type="email"
                  value={email}
                  required
                  autoComplete="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor={passwordId} className="mb-1.5 block text-sm font-semibold">
                  Password
                </label>
                <div className="relative flex items-center">
                  <input
                    id={passwordId}
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    required
                    autoComplete="current-password"
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] py-2.5 pl-3.5 pr-12 text-sm"
                  />
                  <button
                    type="button"
                    aria-pressed={showPassword}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-1.5 inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary inline-flex min-h-12 w-full items-center justify-center px-4 py-3 text-sm"
              >
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
