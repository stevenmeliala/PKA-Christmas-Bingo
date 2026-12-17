import { useId, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Grid3x3, Shield } from 'lucide-react';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const UUID_REGEX =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

export function HomePage() {
  useDocumentTitle('Join Event Bingo');
  const navigate = useNavigate();
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();
  const errId = useId();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const match = input.trim().match(UUID_REGEX);
    if (!match) {
      setError('Paste a valid game link or Game ID (UUID).');
      return;
    }
    setError(null);
    navigate(`/join/${match[0]}`);
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-2xl items-center justify-between px-4 py-4">
        <div className="flex items-center gap-2 font-bold">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-primary)] text-white">
            <Grid3x3 className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>Event Bingo</span>
        </div>
        <Link
          to="/admin"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
        >
          <Shield className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Host Login</span>
        </Link>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8"
      >
        <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-sm">
          <h1 className="text-2xl font-extrabold tracking-tight">
            Ready to play Bingo?
          </h1>
          <p className="mt-2 text-sm text-[var(--color-text-muted)]">
            Scan the event QR code with your phone camera, or paste your joining link
            below to enter the lobby.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3" noValidate>
            <div>
              <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium">
                Game Link or ID
              </label>
              <input
                id={inputId}
                type="text"
                value={input}
                required
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="Paste /join/... link or Game ID"
                aria-invalid={error ? 'true' : undefined}
                aria-describedby={error ? errId : undefined}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (error) setError(null);
                }}
                className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-3 text-sm"
              />
              {error ? (
                <p id={errId} role="alert" className="mt-1.5 text-xs font-medium text-[var(--color-danger)]">
                  {error}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 py-3 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)]"
            >
              <span>Go to Lobby</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
