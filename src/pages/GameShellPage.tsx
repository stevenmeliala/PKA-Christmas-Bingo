import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Bell, Grid3x3, Sparkles, Trophy, User } from 'lucide-react';
import { FestiveBackdrop, HollyAccent, Snowfall } from '../components/ChristmasDecor';
import { ConnectionBadge } from '../components/ConnectionBadge';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { BingoGameView } from '../features/bingo/BingoGameView';
import { GameEndedView } from '../features/bingo/GameEndedView';
import { getPlayerProgress } from '../features/bingo/gameService';
import { LobbyView } from '../features/bingo/LobbyView';
import { ProfileView } from '../features/bingo/ProfileView';
import { LeaderboardTable } from '../features/leaderboard/LeaderboardTable';
import { IncomingRequestDialog } from '../features/signatures/IncomingRequestDialog';
import { RequestsView } from '../features/signatures/RequestsView';
import type { ApproveSignatureResponse } from '../features/signatures/signatureService';
import { useBingoProgress } from '../hooks/useBingoProgress';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useLeaderboard } from '../hooks/useLeaderboard';
import { usePlayerSession } from '../hooks/usePlayerSession';
import { useRealtimeGame } from '../hooks/useRealtimeGame';
import { useSignatureRequests } from '../hooks/useSignatureRequests';
import { getErrorMessage } from '../lib/errors';
import type {
  Game,
  GameResult,
  GameStatus,
  Player,
  Question,
  Signature,
  SignatureRequest,
} from '../types/domain';
import { cn } from '../utils/cn';

type TabId = 'board' | 'requests' | 'leaderboard' | 'profile';

export function GameShellPage() {
  const { gameId } = useParams<{ gameId: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading } = usePlayerSession();

  const [game, setGame] = useState<Game | null>(null);
  const [player, setPlayer] = useState<Player | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [signatures, setSignatures] = useState<Signature[]>([]);
  const [requests, setRequests] = useState<SignatureRequest[]>([]);
  const [result, setResult] = useState<GameResult | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('board');
  const [justStarted, setJustStarted] = useState(false);
  const prevStatusRef = useRef<GameStatus | null>(null);

  const fetchProgress = useCallback(async () => {
    if (!gameId) return;
    setError(null);
    try {
      const progress = await getPlayerProgress(gameId);
      setGame(progress.game);
      setPlayer(progress.player);
      setQuestions(progress.questions ?? []);
      setSignatures(progress.signatures ?? []);
      setRequests(progress.requests ?? []);
      setResult(progress.result ?? null);

      const serverMs = Date.parse(progress.server_time);
      if (!Number.isNaN(serverMs)) {
        setServerOffsetMs(serverMs - Date.now());
      }
    } catch (err) {
      const msg = getErrorMessage(err);
      if (
        msg.toLowerCase().includes('not found') ||
        msg.toLowerCase().includes('registration') ||
        msg.toLowerCase().includes('authentication')
      ) {
        navigate(`/join/${gameId}`, { replace: true });
        return;
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [gameId, navigate]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      if (gameId) navigate(`/join/${gameId}`, { replace: true });
      return;
    }
    void fetchProgress();
  }, [authLoading, user, gameId, navigate, fetchProgress]);

  // Brief festive transition banner when transitioning live from lobby -> running
  useEffect(() => {
    const status = game?.status ?? null;
    if (prevStatusRef.current === 'lobby' && status === 'running') {
      setJustStarted(true);
      const timer = window.setTimeout(() => setJustStarted(false), 3200);
      prevStatusRef.current = status;
      return () => window.clearTimeout(timer);
    }
    prevStatusRef.current = status;
    return undefined;
  }, [game?.status]);

  const {
    entries: leaderboard,
    totalQualifiers,
    loading: lbLoading,
    refresh: refreshLeaderboard,
  } = useLeaderboard(
    gameId,
    Boolean(player && game && (game.status === 'running' || game.status === 'ended')),
  );

  const questionsById = useMemo(() => {
    const map = new Map<string, Question>();
    for (const q of questions) {
      map.set(q.id, q);
    }
    return map;
  }, [questions]);

  const { signatureByQuestionId, lineResult } = useBingoProgress(questions, signatures);

  const handleApprovedSignature = useCallback(
    (_res: ApproveSignatureResponse) => {
      void refreshLeaderboard();
    },
    [refreshLeaderboard],
  );

  const {
    incomingPending,
    outgoingPending,
    history,
    serverNowMs,
    busyIds,
    sending,
    sendRequest,
    approve,
    reject,
    cancel,
  } = useSignatureRequests({
    gameId,
    playerId: player?.id,
    requests,
    serverOffsetMs,
    onRequestsChange: setRequests,
    onApprovedSignature: handleApprovedSignature,
  });

  const handleGameUpdate = useCallback(
    (nextGame: Game) => {
      setGame((prev) => {
        if (prev && prev.status !== nextGame.status) {
          if (nextGame.status === 'running') {
            void fetchProgress();
          } else if (nextGame.status === 'ended') {
            void fetchProgress();
            void refreshLeaderboard();
          }
        }
        return nextGame;
      });
    },
    [fetchProgress, refreshLeaderboard],
  );

  const handleIncomingRequest = useCallback(
    (req: SignatureRequest, _eventType: 'INSERT' | 'UPDATE') => {
      setRequests((prev) => {
        const exists = prev.some((r) => r.id === req.id);
        return exists ? prev.map((r) => (r.id === req.id ? req : r)) : [req, ...prev];
      });
    },
    [],
  );

  const handleOutgoingRequestUpdate = useCallback((req: SignatureRequest) => {
    setRequests((prev) => {
      const exists = prev.some((r) => r.id === req.id);
      return exists ? prev.map((r) => (r.id === req.id ? req : r)) : [req, ...prev];
    });
  }, []);

  const handleSignatureInsert = useCallback((sig: Signature) => {
    setSignatures((prev) => {
      if (prev.some((s) => s.id === sig.id)) return prev;
      return [...prev, sig];
    });
  }, []);

  const handleLeaderboardChange = useCallback(
    (nextResult: GameResult) => {
      if (player && nextResult.player_id === player.id) {
        setResult(nextResult);
      }
      void refreshLeaderboard();
    },
    [player, refreshLeaderboard],
  );

  const handleReconnect = useCallback(() => {
    void fetchProgress();
    void refreshLeaderboard();
  }, [fetchProgress, refreshLeaderboard]);

  const { connectionState } = useRealtimeGame({
    gameId,
    playerId: player?.id,
    enabled: Boolean(player && gameId),
    onGameUpdate: handleGameUpdate,
    onIncomingRequest: handleIncomingRequest,
    onOutgoingRequestUpdate: handleOutgoingRequestUpdate,
    onSignatureInsert: handleSignatureInsert,
    onLeaderboardChange: handleLeaderboardChange,
    onReconnect: handleReconnect,
  });

  const pageTitle = !game
    ? 'Christmas Wonderland Bingo'
    : game.status === 'lobby'
      ? `${game.title} — Lobby`
      : game.status === 'ended'
        ? `${game.title} — Results`
        : game.title;
  useDocumentTitle(pageTitle);

  if (loading || authLoading) {
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-lg px-4 py-12">
        <FestiveBackdrop />
        <LoadingSpinner label="Restoring your Christmas Bingo session..." />
      </main>
    );
  }

  if (error || !game || !player) {
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-lg px-4 py-12">
        <FestiveBackdrop />
        <ErrorBanner
          message={error ?? 'Could not load game session.'}
          onRetry={() => void fetchProgress()}
        />
      </main>
    );
  }

  return (
    <div className="relative flex min-h-dvh flex-col pb-24">
      <FestiveBackdrop />
      {game.status === 'lobby' ? <Snowfall /> : null}

      <header className="festive-hero on-dark sticky top-0 z-20 shadow-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <HollyAccent className="h-4 w-6 shrink-0" />
              <h1 className="font-display truncate text-base font-bold leading-tight text-[#FFFAF0] sm:text-lg">
                {game.title}
              </h1>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <ConnectionBadge state={connectionState} onDark />
            </div>
          </div>

          <div className="shrink-0 rounded-xl border border-[var(--color-gold)] bg-[#0C351C]/80 px-3 py-1.5 text-right shadow-sm">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#FCE9A8]">
              Your ID
            </span>
            <span className="font-mono text-base font-extrabold tracking-widest text-[#FFFAF0]">
              {player.player_code}
            </span>
          </div>
        </div>
        <div className="festive-ribbon" aria-hidden="true" />
      </header>

      {game.status === 'running' ? (
        <IncomingRequestDialog
          incoming={incomingPending}
          questionsById={questionsById}
          serverNowMs={serverNowMs}
          busyIds={busyIds}
          onApprove={approve}
          onReject={reject}
        />
      ) : null}

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-2xl flex-1 px-4 py-5"
      >
        {justStarted ? (
          <div
            role="status"
            className="animate-festive-enter mb-4 flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] px-4 py-2.5 text-sm font-bold text-[var(--color-accent-text)] shadow-sm"
          >
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>The Christmas magic begins! Good luck!</span>
          </div>
        ) : null}

        {game.status === 'lobby' ? (
          <LobbyView game={game} player={player} />
        ) : game.status === 'ended' ? (
          <div className="animate-festive-enter">
            <GameEndedView
              game={game}
              player={player}
              questions={questions}
              signatureByQuestionId={signatureByQuestionId}
              lineResult={lineResult}
              result={result}
              leaderboard={leaderboard}
              totalQualifiers={totalQualifiers}
            />
          </div>
        ) : activeTab === 'board' ? (
          <div className="animate-festive-enter">
            <BingoGameView
              game={game}
              player={player}
              questions={questions}
              signatures={signatures}
              signatureByQuestionId={signatureByQuestionId}
              outgoingPending={outgoingPending}
              lineResult={lineResult}
              result={result}
              serverNowMs={serverNowMs}
              sending={sending}
              busyIds={busyIds}
              onSendRequest={sendRequest}
              onCancelRequest={cancel}
            />
          </div>
        ) : activeTab === 'requests' ? (
          <RequestsView
            playerId={player.id}
            incomingPending={incomingPending}
            outgoingPending={outgoingPending}
            history={history}
            questionsById={questionsById}
            serverNowMs={serverNowMs}
            busyIds={busyIds}
            onApprove={(id) => void approve(id)}
            onReject={(id) => void reject(id)}
            onCancel={(id) => void cancel(id)}
          />
        ) : activeTab === 'leaderboard' ? (
          <section aria-labelledby="live-lb-heading" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HollyAccent className="h-4 w-6 shrink-0" />
                <h2 id="live-lb-heading" className="font-display text-lg font-bold">
                  Christmas Bingo Champions!
                </h2>
              </div>
              <button
                type="button"
                onClick={() => void refreshLeaderboard()}
                className="btn-secondary inline-flex min-h-10 items-center px-3 py-1.5 text-xs"
              >
                Refresh
              </button>
            </div>
            {lbLoading && leaderboard.length === 0 ? (
              <LoadingSpinner label="Loading leaderboard..." />
            ) : (
              <LeaderboardTable
                entries={leaderboard}
                startedAt={game.started_at}
                currentPlayerId={player.id}
                totalQualifiers={totalQualifiers}
              />
            )}
          </section>
        ) : (
          <ProfileView player={player} lineResult={lineResult} result={result} />
        )}
      </main>

      {game.status === 'running' ? (
        <nav
          aria-label="Primary"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--color-accent-border)]/50 bg-[var(--color-surface)]/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_18px_-10px_rgb(20_83_45/0.2)] backdrop-blur"
        >
          <div className="mx-auto grid max-w-2xl grid-cols-4">
            {(
              [
                { id: 'board', label: 'Board', icon: Grid3x3, badge: 0 },
                {
                  id: 'requests',
                  label: 'Requests',
                  icon: Bell,
                  badge: incomingPending.length,
                },
                { id: 'leaderboard', label: 'Leaders', icon: Trophy, badge: 0 },
                { id: 'profile', label: 'My ID', icon: User, badge: 0 },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={selected ? 'page' : undefined}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-2 py-2 text-[11px] font-bold transition-colors',
                    selected
                      ? 'text-[var(--color-primary-text)]'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]',
                  )}
                >
                  {selected ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 h-0.5 w-10 rounded-full bg-[var(--color-gold)]"
                    />
                  ) : null}
                  <div className="relative">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                    {tab.badge > 0 ? (
                      <span className="absolute -right-2.5 -top-1.5 inline-flex min-w-4 items-center justify-center rounded-full bg-[var(--color-crimson)] px-1 text-[10px] font-bold text-[#FFFAF0] tabular-nums">
                        {tab.badge}
                      </span>
                    ) : null}
                  </div>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      ) : null}
    </div>
  );
}
