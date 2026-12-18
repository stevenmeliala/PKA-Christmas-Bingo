import { useEffect, useId, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Lock, LogOut, Sparkles, Trophy, Users } from 'lucide-react';
import {
  ChristmasTreeIllustration,
  FestiveBackdrop,
  HollyAccent,
  OrnamentMark,
  SnowScallopBorder,
  Snowfall,
} from '../components/ChristmasDecor';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { GameStatusBadge } from '../components/StatusBadge';
import { getPlayerProgress, joinGame } from '../features/bingo/gameService';
import { LeaderboardTable } from '../features/leaderboard/LeaderboardTable';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useGame } from '../hooks/useGame';
import { useLeaderboard } from '../hooks/useLeaderboard';
import { usePlayerSession } from '../hooks/usePlayerSession';
import { getErrorMessage } from '../lib/errors';

export function JoinGamePage() {
  const { gameId } = useParams<{ gameId: string }>();
  const navigate = useNavigate();
  const { user, isAdmin, loading: authLoading, ensureAnonymousSession, logout } =
    usePlayerSession();
  const { game, loading: gameLoading, error: gameError, refresh } = useGame(gameId);
  const {
    entries: leaderboard,
    totalQualifiers,
    loading: lbLoading,
  } = useLeaderboard(gameId, game?.status === 'ended');

  const [displayName, setDisplayName] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [checkingExisting, setCheckingExisting] = useState(false);

  const nameId = useId();
  const helpId = useId();
  const errId = useId();

  useDocumentTitle(game ? `Join ${game.title}` : 'Join Game');

  // If this browser already has a registered player for this game, restore right into /game/:gameId
  useEffect(() => {
    if (authLoading || !user || isAdmin || !gameId || !game) {
      return;
    }
    let active = true;
    setCheckingExisting(true);
    getPlayerProgress(gameId)
      .then(() => {
        if (active) {
          navigate(`/game/${gameId}`, { replace: true });
        }
      })
      .catch(() => {
        // Not registered yet in this game — stay on join page
      })
      .finally(() => {
        if (active) setCheckingExisting(false);
      });

    return () => {
      active = false;
    };
  }, [authLoading, user, isAdmin, gameId, game, navigate]);

  const validateName = (raw: string): string | null => {
    const trimmed = raw.trim().replace(/\s+/g, ' ');
    if (trimmed.length < 2) {
      return 'Please enter your name (at least 2 characters).';
    }
    if (trimmed.length > 40) {
      return 'Name must be 40 characters or fewer.';
    }
    return null;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!gameId) return;

    const validation = validateName(displayName);
    if (validation) {
      setFieldError(validation);
      return;
    }

    setFieldError(null);
    setSubmitError(null);
    setSubmitting(true);
    try {
      await ensureAnonymousSession();
      await joinGame(gameId, displayName.trim());
      navigate(`/game/${gameId}`, { replace: true });
    } catch (err) {
      setSubmitError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || gameLoading || checkingExisting) {
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-md px-4 py-12">
        <FestiveBackdrop />
        <LoadingSpinner label="Loading Christmas Bingo details..." />
      </main>
    );
  }

  if (gameError) {
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-md px-4 py-12">
        <FestiveBackdrop />
        <ErrorBanner message={gameError} onRetry={() => void refresh()} />
      </main>
    );
  }

  if (!game) {
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-md px-4 py-12">
        <FestiveBackdrop />
        <div className="festive-card overflow-hidden text-center">
          <div className="festive-ribbon" aria-hidden="true" />
          <div className="p-6">
            <h1 className="font-display text-xl font-bold">Game not found</h1>
            <p className="mt-2 text-sm text-[var(--color-text-muted)]">
              This Bingo game does not exist or has not been opened by the organizer yet.
            </p>
            <Link
              to="/"
              className="btn-primary mt-5 inline-flex min-h-11 items-center justify-center px-5 py-2 text-sm"
            >
              Back Home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="relative min-h-dvh">
      <FestiveBackdrop />
      <Snowfall />

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-8"
      >
        <div className="festive-card overflow-hidden">
          <div className="festive-hero on-dark relative px-6 pt-6 text-center">
            <OrnamentMark className="absolute left-5 top-0 h-10 w-7 opacity-90" tone="red" />
            <OrnamentMark className="absolute right-5 top-0 h-11 w-7 opacity-90" tone="gold" />

            <div className="flex justify-center">
              <GameStatusBadge status={game.status} />
            </div>

            <ChristmasTreeIllustration className="mx-auto mt-3 h-20 w-20 drop-shadow" />
            <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#FCE9A8]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Welcome to Christmas Wonderland!</span>
            </p>
            <h1 className="font-display mt-1 text-2xl font-extrabold tracking-tight text-[#FFFAF0]">
              {game.title}
            </h1>
            <p className="mt-1.5 pb-4 text-xs text-[#FFFAF0]/85 sm:text-sm">
              Gather your friends, discover shared answers, and complete your Christmas Bingo!
            </p>
            <SnowScallopBorder className="-mx-6 w-[calc(100%+3rem)]" />
          </div>

          <div className="p-6 pt-4">
            {isAdmin ? (
              <div className="space-y-3 rounded-2xl border border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] p-4 text-sm">
                <p className="font-bold text-[var(--color-text)]">
                  You are signed in as an Administrator.
                </p>
                <p className="text-xs text-[var(--color-text-muted)]">
                  To avoid mixing sessions, sign out first or open this joining URL in a private
                  browser tab to join as a participant.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="btn-secondary inline-flex min-h-10 items-center gap-1.5 px-3 py-1.5 text-xs"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                  <Link
                    to={`/admin/games/${game.id}`}
                    className="btn-primary inline-flex min-h-10 items-center px-3.5 py-1.5 text-xs"
                  >
                    Open Admin Monitor
                  </Link>
                </div>
              </div>
            ) : game.status === 'lobby' ? (
              <div className="space-y-4">
                <div className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--color-surface-muted)] px-3.5 py-2 text-sm text-[var(--color-text-muted)]">
                  <Users className="h-4 w-4 text-[var(--color-primary-text)]" aria-hidden="true" />
                  <span className="font-bold text-[var(--color-text)] tabular-nums">
                    {game.participant_count}
                  </span>
                  <span>
                    {game.participant_count === 1
                      ? 'participant in lobby'
                      : 'participants in lobby'}
                  </span>
                </div>

                {submitError ? <ErrorBanner message={submitError} /> : null}

                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  <div>
                    <label htmlFor={nameId} className="mb-1 block text-sm font-bold">
                      Your Name <span aria-hidden="true">*</span>
                    </label>
                    <p id={helpId} className="mb-2 text-xs text-[var(--color-text-muted)]">
                      Shown to the event host and to players you exchange Christmas signatures with.
                      You&apos;ll receive a random 4-digit Player ID; the full participant list stays
                      private.
                    </p>
                    <input
                      id={nameId}
                      name="displayName"
                      type="text"
                      value={displayName}
                      required
                      minLength={2}
                      maxLength={40}
                      autoComplete="name"
                      enterKeyHint="go"
                      placeholder="Enter your name"
                      aria-invalid={fieldError ? 'true' : undefined}
                      aria-describedby={fieldError ? `${helpId} ${errId}` : helpId}
                      onChange={(e) => {
                        setDisplayName(e.target.value);
                        if (fieldError) setFieldError(null);
                      }}
                      onBlur={() => {
                        if (displayName.trim().length > 0) {
                          setFieldError(validateName(displayName));
                        }
                      }}
                      className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-base"
                    />
                    {fieldError ? (
                      <p
                        id={errId}
                        role="alert"
                        className="mt-1.5 text-xs font-semibold text-[var(--color-danger)]"
                      >
                        {fieldError}
                      </p>
                    ) : null}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-primary inline-flex min-h-12 w-full items-center justify-center px-4 py-3 text-base"
                  >
                    {submitting ? 'Joining Lobby...' : 'Join Game'}
                  </button>
                </form>
              </div>
            ) : game.status === 'running' ? (
              <div className="space-y-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-4 text-sm">
                <div className="flex items-center gap-2 font-bold">
                  <Lock className="h-4 w-4 text-[var(--color-danger)]" aria-hidden="true" />
                  <span>Registration Closed</span>
                </div>
                <p className="text-[var(--color-text-muted)]">
                  This game is already in progress, so new participants can no longer join.
                </p>
              </div>
            ) : game.status === 'ended' ? (
              <div className="space-y-4">
                <div className="flex items-center justify-center gap-2 text-sm font-semibold text-[var(--color-text-muted)]">
                  <HollyAccent className="h-4 w-6" />
                  <Trophy className="h-4 w-4 text-[var(--color-accent-text)]" aria-hidden="true" />
                  <span>Christmas Bingo Champions!</span>
                </div>
                {lbLoading ? (
                  <LoadingSpinner label="Loading final results..." />
                ) : (
                  <LeaderboardTable
                    entries={leaderboard}
                    startedAt={game.started_at}
                    totalQualifiers={totalQualifiers}
                  />
                )}
              </div>
            ) : (
              <p className="text-center text-sm text-[var(--color-text-muted)]">
                The Christmas magic is still being prepared by the host. Check back shortly!
              </p>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
