import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Pencil, X } from 'lucide-react';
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
import { useToast } from '../hooks/useToast';
import { getErrorMessage } from '../lib/errors';
import { cn } from '../utils/cn';

type AdminTab = 'questions' | 'lobby' | 'live' | 'results';

export function AdminGamePage() {
  const { gameId } = useParams<{ gameId: string }>();
  const { notify } = useToast();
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
        <LoadingSpinner label="Loading game console..." />
      </main>
    );
  }

  if (error || !game) {
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-4xl px-4 py-8">
        <Link
          to="/admin"
          className="mb-4 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-[var(--color-text-muted)]"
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
    try {
      const updated = await updateGameTitle(game.id, titleDraft);
      setGame(updated);
      setEditingTitle(false);
      notify({ title: 'Title updated', tone: 'success' });
    } catch (err) {
      notify({ title: 'Rename failed', message: getErrorMessage(err), tone: 'error' });
    }
  };

  const handleSaveQuestions = async (texts: string[]) => {
    const saved = await saveGameQuestions(game.id, texts);
    setQuestions(saved);
    notify({ title: '16 questions saved', tone: 'success' });
  };

  const handleOpenLobby = async () => {
    const updated = await openGameLobby(game.id);
    setGame(updated);
    setTab('lobby');
    notify({
      title: 'Lobby opened',
      message: 'Participants can now scan the QR code to join.',
      tone: 'success',
    });
  };

  const handleRemovePlayer = async (playerId: string) => {
    try {
      await removePlayer(game.id, playerId);
      setRoster((prev) => prev.filter((p) => p.id !== playerId));
      notify({ title: 'Participant removed', tone: 'info' });
    } catch (err) {
      notify({ title: 'Could not remove', message: getErrorMessage(err), tone: 'error' });
    }
  };

  const handleStartGame = async () => {
    try {
      const updated = await startGame(game.id);
      setGame(updated);
      setTab('live');
      notify({ title: 'Game started!', message: 'All players received the start event.', tone: 'success' });
    } catch (err) {
      notify({ title: 'Start failed', message: getErrorMessage(err), tone: 'error' });
    }
  };

  const handleEndGame = async () => {
    try {
      const res = await endGame(game.id);
      setGame(res.game);
      setLeaderboard(res.leaderboard);
      setTab('results');
      notify({ title: 'Game ended', message: 'Final leaderboard published.', tone: 'info' });
    } catch (err) {
      notify({ title: 'End game failed', message: getErrorMessage(err), tone: 'error' });
    }
  };

  const tabs: Array<{ id: AdminTab; label: string; visible: boolean }> = [
    { id: 'questions', label: `Questions (${questions.length}/16)`, visible: true },
    { id: 'lobby', label: `Lobby & QR (${game.participant_count})`, visible: game.status !== 'draft' },
    { id: 'live', label: 'Live Monitor', visible: game.status === 'running' },
    { id: 'results', label: 'Final Results', visible: game.status === 'ended' },
  ];

  return (
    <div className="min-h-dvh">
      <header className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto max-w-4xl px-4 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              to="/admin"
              className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>All Games</span>
            </Link>
            <div className="flex items-center gap-2">
              <ConnectionBadge state={connectionState} />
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
                  className="min-w-0 flex-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-base font-bold"
                />
                <button
                  type="submit"
                  aria-label="Save title"
                  className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl bg-[var(--color-primary)] text-white"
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
                  className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-[var(--color-border)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-extrabold tracking-tight">{game.title}</h1>
                {canEditTitle ? (
                  <button
                    type="button"
                    aria-label="Rename game"
                    onClick={() => setEditingTitle(true)}
                    className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)]"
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
                  onClick={() => setTab(t.id)}
                  className={cn(
                    'min-h-10 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                    tab === t.id
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]',
                  )}
                >
                  {t.label}
                </button>
              ))}
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-4xl px-4 py-6">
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
