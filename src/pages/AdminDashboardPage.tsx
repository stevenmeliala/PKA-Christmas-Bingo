import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ChevronRight, Grid3x3, LogOut, Plus, Settings, Users } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ModalDialog } from '../components/ModalDialog';
import { GameStatusBadge } from '../components/StatusBadge';
import { ThemeToggle } from '../components/ThemeToggle';
import { listAdminGames } from '../features/admin/adminService';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { usePlayerSession } from '../hooks/usePlayerSession';
import { getErrorMessage } from '../lib/errors';
import type { Game } from '../types/domain';

export function AdminDashboardPage() {
  useDocumentTitle('Admin Dashboard');
  const { user, logout } = usePlayerSession();
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const loadGames = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listAdminGames();
      setGames(list);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGames();
  }, [loadGames]);

  return (
    <div className="min-h-dvh">
      <header className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-primary)] text-white">
              <Grid3x3 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-base font-bold leading-tight">Event Bingo Admin</h1>
              {user?.email ? (
                <p className="text-xs text-[var(--color-text-muted)]">{user.email}</p>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Appearance settings"
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-[var(--color-border)] hover:bg-[var(--color-surface-muted)]"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--color-border)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--color-surface-muted)]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-4xl px-4 py-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight">Your Bingo Games</h2>
            <p className="text-sm text-[var(--color-text-muted)]">
              Create an event board, generate the joining QR code, and run the game live.
            </p>
          </div>

          <Link
            to="/admin/games/new"
            className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[var(--color-primary-hover)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create Game</span>
          </Link>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading your games..." />
        ) : error ? (
          <ErrorBanner message={error} onRetry={() => void loadGames()} />
        ) : games.length === 0 ? (
          <EmptyState
            icon={<Grid3x3 className="h-5 w-5" aria-hidden="true" />}
            title="No Bingo games yet"
            description="Create your first 4×4 Bingo board to prepare questions and generate a QR code."
            action={
              <Link
                to="/admin/games/new"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create First Game</span>
              </Link>
            }
          />
        ) : (
          <ul className="space-y-3">
            {games.map((g) => (
              <li key={g.id}>
                <Link
                  to={`/admin/games/${g.id}`}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm transition-colors hover:border-[var(--color-primary)]/50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-base font-bold">{g.title}</h3>
                      <GameStatusBadge status={g.status} />
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-[var(--color-text-muted)]">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        {g.participant_count} participants
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        {new Date(g.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-[var(--color-text-muted)]" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>

      <ModalDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Settings"
      >
        <ThemeToggle />
      </ModalDialog>
    </div>
  );
}
