import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ChevronRight, Grid3x3, LogOut, Plus, Settings, Users } from 'lucide-react';
import {
  ChristmasTreeIllustration,
  FestiveBackdrop,
} from '../components/ChristmasDecor';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingSpinner } from '../components/LoadingSpinner';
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
    <div className="relative min-h-dvh">
      <FestiveBackdrop />

      <header className="festive-hero on-dark shadow-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4A72C]/60 bg-[#0C351C]/75 p-1">
              <ChristmasTreeIllustration className="h-8 w-8" />
            </span>
            <div>
              <h1 className="font-display text-base font-bold leading-tight text-[#FFFAF0] sm:text-lg">
                Christmas Bingo Admin
              </h1>
              {user?.email ? (
                <p className="text-xs text-[#FFFAF0]/80">{user.email}</p>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSettingsOpen((v) => !v)}
              aria-expanded={settingsOpen}
              aria-controls="admin-appearance-settings"
              aria-label="Appearance settings"
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-[#FFFAF0]/30 bg-[#0C351C]/50 text-[#FFFAF0] transition-colors hover:bg-[#0C351C]/80"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#FFFAF0]/30 bg-[#0C351C]/50 px-3 py-1.5 text-xs font-semibold text-[#FFFAF0] transition-colors hover:bg-[#0C351C]/80"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
        <div className="festive-ribbon" aria-hidden="true" />
      </header>

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-4xl px-4 py-6">
        {settingsOpen ? (
          <div id="admin-appearance-settings" className="mb-6">
            <ThemeToggle />
          </div>
        ) : null}

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold tracking-tight sm:text-2xl">
              Your Bingo Games
            </h2>
            <p className="text-sm text-[var(--color-text-muted)]">
              Create an event board, generate the joining QR code, and run the game live.
            </p>
          </div>

          <Link
            to="/admin/games/new"
            className="btn-primary inline-flex min-h-12 items-center gap-2 px-5 py-2.5 text-sm"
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
            description="Create your first 3×3 Bingo board to prepare questions and generate a QR code."
            action={
              <Link
                to="/admin/games/new"
                className="btn-primary inline-flex min-h-11 items-center gap-2 px-4 py-2 text-sm"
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
                  className="festive-card flex items-center justify-between gap-4 p-4 transition-colors hover:border-[var(--color-gold)]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display truncate text-base font-bold">{g.title}</h3>
                      <GameStatusBadge status={g.status} />
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-[var(--color-text-muted)]">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Users className="h-3.5 w-3.5 text-[var(--color-primary-text)]" aria-hidden="true" />
                        {g.participant_count} participants
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-[var(--color-accent-text)]" aria-hidden="true" />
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
    </div>
  );
}
