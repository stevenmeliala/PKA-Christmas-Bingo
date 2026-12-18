import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Pencil, QrCode, Trophy, X } from 'lucide-react';
import { FestiveBackdrop, HollyAccent } from '../components/ChristmasDecor';
import { ConnectionBadge } from '../components/ConnectionBadge';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { GameStatusBadge } from '../components/StatusBadge';
import { ActiveGameMonitorView } from '../features/admin/ActiveGameMonitorView';
import {
  endGame,
  openGameLobby,
  removePlayer,
  saveGameQuestions,
  startGame,
  updateGameTitle,
} from '../features/admin/adminService';
import { FinalResultsView } from '../features/admin/FinalResultsView';
import { LobbyMonitorView } from '../features/admin/LobbyMonitorView';
import { QuestionEditorView } from '../features/admin/QuestionEditorView';
import { useAdminGame } from '../hooks/useAdminGame';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { getErrorMessage } from '../lib/errors';
import { cn } from '../utils/cn';

type AdminTab = 'questions' | 'lobby' | 'live' | 'results';

export function AdminGamePage() {
  const { gameId } = useParams<{ gameId: string }>();
  const {
    game,
    setGame,
    questions,
    setQuestions,
    roster,
    setRoster,
    leaderboard,
    setLeaderboard,
    totalQualifiers,
    loading,
    error,
    connectionState,
    refreshAll,
  } = useAdminGame(gameId);

  const [tab, setTab] = useState<AdminTab>('questions');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  useDocumentTitle(game ? `Admin: ${game.title}` : 'Manage Game');

  useEffect(() => {
    if (!game) return;
    setTitleDraft(game.title);
    if (game.status === 'draft') setTab('questions');
    else if (game.status === 'lobby') setTab('lobby');
    else if (game.status === 'running') setTab('live');
    else if (game.status === 'ended') setTab('results');
  }, [game?.id, game?.status]);

  if (loading) {
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-4xl px-4 py-12">
        <FestiveBackdrop />
        <LoadingSpinner label="Loading game console..." />
      </main>
    );
  }

  if (error || !game) {
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-4xl px-4 py-8">
        <FestiveBackdrop />
        <Link
          to="/admin"
          className="btn-secondary mb-4 inline-flex min-h-10 items-center gap-1.5 px-3 py-1.5 text-sm"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Dashboard</span>
        </Link>
        <ErrorBanner
          message={error ?? 'Game not found or you do not have access.'}
          onRetry={() => void refreshAll()}
        />
      </main>
    );
  }

  const canEditTitle = game.status === 'draft' || game.status === 'lobby';

  const handleRename = async (e: FormEvent) => {
    e.preventDefault();
    setActionError(null);
    try {
      const updated = await updateGameTitle(game.id, titleDraft);
      setGame(updated);
      setEditingTitle(false);
    } catch (err) {
      setActionError(getErrorMessage(err));
    }
  };

  const handleSaveQuestions = async (texts: string[]) => {
    const saved = await saveGameQuestions(game.id, texts);
    setQuestions(saved);
  };

  const handleOpenLobby = async () => {
    const updated = await openGameLobby(game.id);
    setGame(updated);
    setTab('lobby');
  };

  const handleRemovePlayer = async (playerId: string) => {
    setActionError(null);
    try {
      await removePlayer(game.id, playerId);
      setRoster((prev) => prev.filter((p) => p.id !== playerId));
    } catch (err) {
      setActionError(getErrorMessage(err));
    }
  };

  const handleStartGame = async () => {
    setActionError(null);
    try {
      const updated = await startGame(game.id);
      setGame(updated);
      setTab('live');
    } catch (err) {
      setActionError(getErrorMessage(err));
    }
  };

  const handleEndGame = async () => {
    setActionError(null);
    try {
      const res = await endGame(game.id);
      setGame(res.game);
      setLeaderboard(res.leaderboard);
      setTab('results');
    } catch (err) {
      setActionError(getErrorMessage(err));
    }
  };

  const tabs: Array<{ id: AdminTab; label: string; visible: boolean }> = [
    { id: 'questions', label: `Questions (${questions.length}/9)`, visible: true },
    { id: 'lobby', label: `Lobby & QR (${game.participant_count})`, visible: game.status !== 'draft' },
    { id: 'live', label: 'Live Monitor', visible: game.status === 'running' },
    { id: 'results', label: 'Final Results', visible: game.status === 'ended' },
  ];

  return (
    <div className="relative min-h-dvh">
      <FestiveBackdrop />

      <header className="festive-hero on-dark shadow-md">
        <div className="mx-auto max-w-4xl px-4 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              to="/admin"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#FFFAF0]/25 bg-[#0C351C]/50 px-3 py-1 text-xs font-semibold text-[#FFFAF0]/90 transition-colors hover:bg-[#0C351C]/80 hover:text-[#FFFAF0]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>All Games</span>
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              {game.status === 'running' || game.status === 'ended' ? (
                <Link
                  to={`/admin/games/${game.id}/leaderboard`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[#D4A72C]/70 bg-[#0C351C]/65 px-3 py-0.5 text-xs font-semibold text-[#FFFAF0] hover:bg-[#0C351C]/90"
                >
                  <Trophy className="h-3.5 w-3.5 text-[#FCE9A8]" aria-hidden="true" />
                  <span>Leaderboard Screen</span>
                </Link>
              ) : null}
              {game.status !== 'draft' ? (
                <Link
                  to={`/admin/games/${game.id}/qr`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[#FFFAF0]/35 bg-[#0C351C]/65 px-3 py-0.5 text-xs font-semibold text-[#FFFAF0] hover:bg-[#0C351C]/90"
                >
                  <QrCode className="h-3.5 w-3.5 text-[#FCE9A8]" aria-hidden="true" />
                  <span>Show QR Only</span>
                </Link>
              ) : null}
              <ConnectionBadge state={connectionState} onDark />
              <GameStatusBadge status={game.status} />
            </div>
          </div>

          <div className="mt-3">
            {editingTitle ? (
              <form onSubmit={handleRename} className="flex items-center gap-2">
                <label htmlFor="edit-title" className="visually-hidden">
                  Game title
                </label>
                <input
                  id="edit-title"
                  type="text"
                  value={titleDraft}
                  maxLength={100}
                  autoFocus
                  onChange={(e) => setTitleDraft(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-[#D4A72C] bg-[#FFFAF0] px-3 py-1.5 text-base font-bold text-[#1A261E]"
                />
                <button
                  type="submit"
                  aria-label="Save title"
                  className="btn-gold inline-flex min-h-10 min-w-10 items-center justify-center"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Cancel rename"
                  onClick={() => {
                    setEditingTitle(false);
                    setTitleDraft(game.title);
                  }}
                  className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-[#FFFAF0]/35 bg-[#0C351C]/60 text-[#FFFAF0] hover:bg-[#0C351C]/90"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-2">
                <HollyAccent className="h-4 w-6 shrink-0" />
                <h1 className="font-display text-xl font-extrabold tracking-tight text-[#FFFAF0] sm:text-2xl">
                  {game.title}
                </h1>
                {canEditTitle ? (
                  <button
                    type="button"
                    aria-label="Rename game"
                    onClick={() => setEditingTitle(true)}
                    className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg text-[#FFFAF0]/80 hover:bg-[#0C351C]/60 hover:text-[#FFFAF0]"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            )}
          </div>

          <nav aria-label="Game management sections" className="mt-4 flex flex-wrap gap-2">
            {tabs
              .filter((t) => t.visible)
              .map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-current={tab === t.id ? 'page' : undefined}
                  onClick={() => {
                    setActionError(null);
                    setTab(t.id);
                  }}
                  className={cn(
                    'min-h-10 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors',
                    tab === t.id
                      ? 'border-[var(--color-gold)] bg-[#FFFAF0] text-[#14532D] shadow-sm'
                      : 'border-[#FFFAF0]/25 bg-[#0C351C]/45 text-[#FFFAF0]/85 hover:bg-[#0C351C]/75 hover:text-[#FFFAF0]',
                  )}
                >
                  {t.label}
                </button>
              ))}
          </nav>
        </div>
        <div className="festive-ribbon" aria-hidden="true" />
      </header>

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-4xl px-4 py-6">
        {actionError ? (
          <div className="mb-4">
            <ErrorBanner message={actionError} />
          </div>
        ) : null}
        {tab === 'questions' ? (
          <QuestionEditorView
            gameStatus={game.status}
            savedQuestions={questions}
            onSaveQuestions={handleSaveQuestions}
            onOpenLobby={handleOpenLobby}
          />
        ) : tab === 'lobby' ? (
          <LobbyMonitorView
            game={game}
            roster={roster}
            questionCount={questions.length}
            onRemovePlayer={handleRemovePlayer}
            onStartGame={handleStartGame}
          />
        ) : tab === 'live' ? (
          <ActiveGameMonitorView
            game={game}
            roster={roster}
            leaderboard={leaderboard}
            totalQualifiers={totalQualifiers}
            onEndGame={handleEndGame}
          />
        ) : (
          <FinalResultsView
            game={game}
            leaderboard={leaderboard}
            roster={roster}
            totalQualifiers={totalQualifiers}
          />
        )}
      </main>
    </div>
  );
}
