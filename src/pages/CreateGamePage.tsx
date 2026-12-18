import { useId, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus } from 'lucide-react';
import { FestiveBackdrop, HollyAccent } from '../components/ChristmasDecor';
import { ErrorBanner } from '../components/ErrorBanner';
import { createGame } from '../features/admin/adminService';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { getErrorMessage } from '../lib/errors';

export function CreateGamePage() {
  useDocumentTitle('Create Game');
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleId = useId();
  const helpId = useId();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = title.trim();
    if (!cleaned) {
      setError('Please enter a game title.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const game = await createGame(cleaned);
      navigate(`/admin/games/${game.id}`, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-dvh">
      <FestiveBackdrop />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-lg px-4 py-8">
        <Link
          to="/admin"
          className="btn-secondary mb-4 inline-flex min-h-10 items-center gap-1.5 px-3 py-1.5 text-sm"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Dashboard</span>
        </Link>

        <div className="festive-card overflow-hidden">
          <div className="festive-ribbon" aria-hidden="true" />
          <div className="p-6">
            <div className="flex items-center gap-2">
              <HollyAccent className="h-4 w-6 shrink-0" />
              <h1 className="font-display text-2xl font-extrabold tracking-tight">
                Create Bingo Game
              </h1>
            </div>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
              Start by naming your event. Next, you&apos;ll configure the 9 board questions.
            </p>

            {error ? (
              <div className="mt-4">
                <ErrorBanner message={error} />
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label htmlFor={titleId} className="mb-1.5 block text-sm font-semibold">
                  Game Title <span aria-hidden="true">*</span>
                </label>
                <p id={helpId} className="mb-2 text-xs text-[var(--color-text-muted)]">
                  Shown to participants on the registration screen, lobby, and Bingo header.
                </p>
                <input
                  id={titleId}
                  type="text"
                  value={title}
                  required
                  autoFocus
                  maxLength={100}
                  aria-describedby={helpId}
                  placeholder="e.g. PKA Christmas Gathering Bingo"
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary inline-flex min-h-12 w-full items-center justify-center gap-2 px-4 py-3 text-sm"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{submitting ? 'Creating...' : 'Create Draft Game'}</span>
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
