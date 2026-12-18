import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Award,
  Clock,
  Crown,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  QrCode,
  Trophy,
  Users,
} from 'lucide-react';
import {
  ChristmasTreeIllustration,
  FestiveBackdrop,
  HollyAccent,
} from '../components/ChristmasDecor';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useAdminGame } from '../hooks/useAdminGame';
import { useCountdown } from '../hooks/useCountdown';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { cn } from '../utils/cn';
import { formatElapsed } from '../utils/time';

export function AdminLeaderboardPage() {
  const { gameId } = useParams<{ gameId: string }>();
  const {
    game,
    roster,
    leaderboard,
    totalQualifiers,
    loading,
    error,
    refreshAll,
  } = useAdminGame(gameId);

  const [showNames, setShowNames] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const nowMs = useCountdown(game?.status === 'running', 1000);

  useDocumentTitle(game ? `Leaderboard — ${game.title}` : 'Live Leaderboard');

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if fullscreen blocked
    }
  };

  if (loading) {
    return (
      <main
        id="main-content"
        tabIndex={-1}
        className="flex min-h-dvh items-center justify-center px-4"
      >
        <FestiveBackdrop />
        <LoadingSpinner label="Loading live leaderboard..." />
      </main>
    );
  }

  if (error || !game) {
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-md px-4 py-12">
        <FestiveBackdrop />
        <ErrorBanner
          message={error ?? 'Game not found or you do not have access.'}
          onRetry={() => void refreshAll()}
        />
      </main>
    );
  }

  const rankedIds = new Set(leaderboard.map((e) => e.player_id));
  const contenders = roster
    .filter((p) => !rankedIds.has(p.id) && (p.completed_lines > 0 || p.completed_cells > 0))
    .slice(0, 5);

  const elapsedText =
    game.status === 'running' && game.started_at
      ? formatElapsed(game.started_at, new Date(nowMs).toISOString())
      : game.status === 'ended' && game.started_at && game.ended_at
        ? formatElapsed(game.started_at, game.ended_at)
        : '00:00';

  return (
    <div className="relative flex min-h-dvh flex-col px-4 py-4 sm:px-8 sm:py-6">
      <FestiveBackdrop />
      <ConfettiBurst
        active={leaderboard.length > 0}
        triggerKey={leaderboard.map((e) => e.player_id).join(',')}
        intensity="celebration"
      />

      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-end gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/admin/games/${game.id}/qr`}
            className="btn-secondary inline-flex min-h-10 items-center gap-1.5 px-3 py-1.5 text-xs"
          >
            <QrCode className="h-3.5 w-3.5 text-[var(--color-primary-text)]" aria-hidden="true" />
            <span>QR Screen</span>
          </Link>

          <button
            type="button"
            onClick={() => setShowNames((v) => !v)}
            className="btn-secondary inline-flex min-h-10 items-center gap-1.5 px-3 py-1.5 text-xs"
          >
            {showNames ? (
              <>
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hide Names</span>
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Show Names</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="btn-secondary inline-flex min-h-10 items-center gap-1.5 px-3 py-1.5 text-xs"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
          </button>
        </div>
      </div>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center py-6"
      >
        <div className="text-center">
          <div className="flex items-center justify-center gap-2">
            <HollyAccent className="h-5 w-7 shrink-0" />
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[var(--color-danger)] sm:text-sm">
              Christmas Bingo Champions!
            </p>
            <HollyAccent className="h-5 w-7 shrink-0" />
          </div>

          <h1 className="font-display mt-1 text-3xl font-extrabold tracking-tight sm:text-5xl">
            {game.title}
          </h1>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-sm font-bold">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-1.5 tabular-nums">
              <Users className="h-4 w-4 text-[var(--color-primary-text)]" aria-hidden="true" />
              {roster.length} Players
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] px-4 py-1.5 text-[var(--color-accent-text)] tabular-nums">
              <Trophy className="h-4 w-4" aria-hidden="true" />
              {Math.min(5, leaderboard.length)} / 5 Winners
              {totalQualifiers > 5 ? ` (${totalQualifiers} finished)` : ''}
            </span>
            {game.started_at ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-1.5 font-mono tabular-nums">
                <Clock className="h-4 w-4 text-[var(--color-primary-text)]" aria-hidden="true" />
                {elapsedText}
              </span>
            ) : null}
          </div>
        </div>

        <section aria-labelledby="screen-top5" className="mt-8">
          <h2 id="screen-top5" className="visually-hidden">
            Top 5 Winners
          </h2>

          {leaderboard.length === 0 ? (
            <div className="festive-card border-2 border-dashed border-[var(--color-accent-border)]/70 px-6 py-12 text-center">
              <ChristmasTreeIllustration className="mx-auto h-20 w-20" />
              <p className="font-display mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Race to 3 Lines — First 5 Win!
              </p>
              <p className="mt-2 text-base text-[var(--color-text-muted)]">
                Winners will appear here live the moment they complete 3 Bingo lines.
              </p>
            </div>
          ) : (
            <ol className="space-y-3">
              {leaderboard.map((entry, idx) => {
                const rank = entry.rank ?? idx + 1;
                const displayLabel =
                  showNames && entry.display_name
                    ? entry.display_name
                    : `Player #${entry.player_code}`;
                return (
                  <li
                    key={entry.player_id}
                    className={cn(
                      'festive-card flex items-center justify-between gap-4 px-5 py-4 transition-all sm:px-7 sm:py-5',
                      rank === 1 && 'border-2 border-[var(--color-gold)] bg-[var(--color-accent-soft)]',
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-4 sm:gap-5">
                      <span
                        className={cn(
                          'inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-xl font-extrabold tabular-nums sm:h-14 sm:w-14 sm:text-2xl',
                          rank === 1 &&
                            'bg-[var(--color-gold)] text-[#1A1405] ring-2 ring-[var(--color-gold)]/45',
                          rank === 2 && 'bg-[#E5E0D5] text-[#1A261E]',
                          rank === 3 && 'bg-[var(--color-burgundy)] text-[#FFFAF0]',
                          rank > 3 &&
                            'bg-[var(--color-surface-muted)] text-[var(--color-text)]',
                        )}
                      >
                        {rank === 1 ? (
                          <Crown className="h-6 w-6 sm:h-7 sm:w-7" aria-label="1st place" />
                        ) : (
                          `#${rank}`
                        )}
                      </span>

                      <div className="min-w-0">
                        <p className="font-display truncate text-xl font-extrabold tracking-tight sm:text-3xl">
                          {displayLabel}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs font-semibold text-[var(--color-text-muted)] sm:text-sm">
                          <span className="rounded-lg bg-[var(--color-surface-muted)] px-2 py-0.5 font-mono">
                            ID #{entry.player_code}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Award
                              className="h-4 w-4 text-[var(--color-accent-text)]"
                              aria-hidden="true"
                            />
                            {entry.completed_line_count} lines
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                        Time
                      </p>
                      <p className="font-mono text-xl font-extrabold tabular-nums sm:text-3xl">
                        {formatElapsed(game.started_at, entry.completed_at)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {leaderboard.length < 5 && contenders.length > 0 ? (
          <section aria-labelledby="screen-contenders" className="mt-8">
            <h2
              id="screen-contenders"
              className="mb-3 text-center text-xs font-bold uppercase tracking-widest text-[var(--color-text-muted)]"
            >
              Closest Contenders
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-5">
              {contenders.map((p) => (
                <div
                  key={p.id}
                  className="festive-card p-3 text-center"
                >
                  <p className="truncate text-sm font-bold">
                    {showNames ? p.display_name : `#${p.player_code}`}
                  </p>
                  <p className="mt-1 font-mono text-xs font-bold text-[var(--color-primary-text)] tabular-nums">
                    {p.completed_lines} lines · {p.completed_cells}/9
                  </p>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}
