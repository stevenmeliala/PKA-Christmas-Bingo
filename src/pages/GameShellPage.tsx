import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Bell, Grid3x3, Trophy, User } from 'lucide-react';
import { ConnectionBadge } from '../components/ConnectionBadge';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { BingoGameView } from '../features/bingo/BingoGameView';
import { GameEndedView } from '../features/bingo/GameEndedView';
import { getPlayerProgress } from '../features/bingo/gameService';
import { LobbyView } from '../features/bingo/LobbyView';
import { ProfileView } from '../features/bingo/ProfileView';
import { LeaderboardTable } from '../features/leaderboard/LeaderboardTable';
import { IncomingRequestBanner } from '../features/signatures/IncomingRequestBanner';
import { RequestsView } from '../features/signatures/RequestsView';
import type { ApproveSignatureResponse } from '../features/signatures/signatureService';
import { useBingoProgress } from '../hooks/useBingoProgress';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useLeaderboard } from '../hooks/useLeaderboard';
import { usePlayerSession } from '../hooks/usePlayerSession';
import { useRealtimeGame } from '../hooks/useRealtimeGame';
import { useSignatureRequests } from '../hooks/useSignatureRequests';
import { useToast } from '../hooks/useToast';
import { getErrorMessage } from '../lib/errors';
import type {
  Game,
  GameResult,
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
  const { notify } = useToast();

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

  const handleToastNotify = useCallback(
    (title: string, message?: string, tone: 'info' | 'success' | 'warning' | 'error' = 'info') => {
      notify({ title, message, tone });
    },
    [notify],
  );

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
    onNotify: handleToastNotify,
  });

  const handleGameUpdate = useCallback(
    (nextGame: Game) => {
      setGame((prev) => {
        if (prev && prev.status !== nextGame.status) {
          if (nextGame.status === 'running') {
            notify({
              title: 'Game Started!',
              message: 'Your 4×4 Bingo board is now live.',
              tone: 'success',
            });
            void fetchProgress();
          } else if (nextGame.status === 'ended') {
            notify({
              title: 'Game Ended',
              message: 'Final results are ready.',
              tone: 'info',
            });
            void fetchProgress();
            void refreshLeaderboard();
          }
        }
        return nextGame;
      });
    },
    [fetchProgress, refreshLeaderboard, notify],
  );

  const handleIncomingRequest = useCallback(
    (req: SignatureRequest, eventType: 'INSERT' | 'UPDATE') => {
      setRequests((prev) => {
        const exists = prev.some((r) => r.id === req.id);
        return exists ? prev.map((r) => (r.id === req.id ? req : r)) : [req, ...prev];
      });
      if (eventType === 'INSERT' && req.status === 'pending') {
        notify({
          title: 'Signature request received',
          message: `Player ${req.owner_player_code} wants you to confirm a shared answer.`,
          tone: 'warning',
        });
      }
    },
    [notify],
  );

  const handleOutgoingRequestUpdate = useCallback(
    (req: SignatureRequest) => {
      setRequests((prev) => {
        const existing = prev.find((r) => r.id === req.id);
        if (existing && existing.status === 'pending' && req.status !== 'pending') {
          if (req.status === 'approved') {
            notify({
              title: 'Signature approved!',
              message: `${req.signer_player_code} signed your square.`,
              tone: 'success',
            });
          } else if (req.status === 'rejected') {
            notify({
              title: 'Request declined',
              message: `${req.signer_player_code} declined your signature request.`,
              tone: 'info',
            });
          } else if (req.status === 'expired') {
            notify({
              title: 'Request expired',
              message: `Request to ${req.signer_player_code} timed out.`,
              tone: 'warning',
            });
          }
        }
        const exists = prev.some((r) => r.id === req.id);
        return exists ? prev.map((r) => (r.id === req.id ? req : r)) : [req, ...prev];
      });
    },
    [notify],
  );

  const handleSignatureInsert = useCallback(
    (sig: Signature) => {
      setSignatures((prev) => {
        if (prev.some((s) => s.id === sig.id)) return prev;
        return [...prev, sig];
      });
    },
    [],
  );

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
    ? 'Bingo Game'
    : game.status === 'lobby'
      ? `${game.title} — Lobby`
      : game.status === 'ended'
        ? `${game.title} — Results`
        : game.title;
  useDocumentTitle(pageTitle);

  if (loading || authLoading) {
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-lg px-4 py-12">
        <LoadingSpinner label="Restoring your Bingo session..." />
      </main>
    );
  }

  if (error || !game || !player) {
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-lg px-4 py-12">
        <ErrorBanner
          message={error ?? 'Could not load game session.'}
          onRetry={() => void fetchProgress()}
        />
      </main>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col pb-24">
      <header className="sticky top-0 z-20 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold leading-tight">{game.title}</h1>
            <div className="mt-0.5 flex items-center gap-2">
              <ConnectionBadge state={connectionState} />
            </div>
          </div>

          <div className="shrink-0 rounded-xl border border-emerald-500/30 bg-[var(--color-primary-soft)] px-3 py-1.5 text-right">
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--color-primary)]">
              Your ID
            </span>
            <span className="font-mono text-base font-extrabold tracking-widest">
              {player.player_code}
            </span>
          </div>
        </div>
      </header>

      {game.status === 'running' ? (
        <IncomingRequestBanner
          incoming={incomingPending}
          questionsById={questionsById}
          serverNowMs={serverNowMs}
          busyIds={busyIds}
          onApprove={(id) => void approve(id)}
          onReject={(id) => void reject(id)}
          onViewAll={() => setActiveTab('requests')}
        />
      ) : null}

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-2xl flex-1 px-4 py-5"
      >
        {game.status === 'lobby' ? (
          <LobbyView game={game} player={player} />
        ) : game.status === 'ended' ? (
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
        ) : activeTab === 'board' ? (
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
            <div className="flex items-center justify-between">
              <h2 id="live-lb-heading" className="text-lg font-bold">
                Top 5 Leaderboard
              </h2>
              <button
                type="button"
                onClick={() => void refreshLeaderboard()}
                className="inline-flex min-h-10 items-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--color-surface-muted)]"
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
          className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--color-border)] bg-[var(--color-surface)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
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
                    'relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-2 py-2 text-[11px] font-semibold transition-colors',
                    selected
                      ? 'text-[var(--color-primary)]'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]',
                  )}
                >
                  <div className="relative">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                    {tab.badge > 0 ? (
                      <span className="absolute -right-2.5 -top-1.5 inline-flex min-w-4 items-center justify-center rounded-full bg-[var(--color-accent)] px-1 text-[10px] font-bold text-white tabular-nums">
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
