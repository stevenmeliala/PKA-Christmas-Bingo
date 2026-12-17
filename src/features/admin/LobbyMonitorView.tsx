import { useState } from 'react';
import { Play, Trash2, Users } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { EmptyState } from '../../components/EmptyState';
import type { Game, RosterPlayer } from '../../types/domain';
import { formatClockTime } from '../../utils/time';
import { QrCodeCard } from './QrCodeCard';

interface LobbyMonitorViewProps {
  game: Game;
  roster: readonly RosterPlayer[];
  questionCount: number;
  onRemovePlayer: (playerId: string) => Promise<void>;
  onStartGame: () => Promise<void>;
}

export function LobbyMonitorView({
  game,
  roster,
  questionCount,
  onRemovePlayer,
  onStartGame,
}: LobbyMonitorViewProps) {
  const [confirmStartOpen, setConfirmStartOpen] = useState(false);
  const [playerToRemove, setPlayerToRemove] = useState<RosterPlayer | null>(null);
  const [busy, setBusy] = useState(false);

  const handleConfirmStart = async () => {
    setBusy(true);
    try {
      await onStartGame();
      setConfirmStartOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmRemove = async () => {
    if (!playerToRemove) return;
    setBusy(true);
    try {
      await onRemovePlayer(playerToRemove.id);
      setPlayerToRemove(null);
    } finally {
      setBusy(false);
    }
  };

  const startWarning =
    roster.length < 2
      ? `Only ${roster.length} participant${roster.length === 1 ? '' : 's'} registered so far. Once started, questions are locked and new participants cannot join.`
      : `All ${roster.length} registered participants will enter the active game immediately. Questions will lock and late joining will close.`;

  return (
    <div className="space-y-6">
      <QrCodeCard gameId={game.id} gameTitle={game.title} />

      <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
              <Users className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                Registered Participants
              </p>
              <p className="text-2xl font-extrabold tabular-nums">
                {game.participant_count}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={game.status !== 'lobby' || questionCount !== 16}
            onClick={() => setConfirmStartOpen(true)}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[var(--color-primary)] px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>Start Game Now</span>
          </button>
        </div>
      </section>

      <section aria-labelledby="roster-heading" className="space-y-3">
        <div>
          <h2 id="roster-heading" className="text-base font-bold">
            Private Participant List ({roster.length})
          </h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            Real names are visible only to you as the administrator. Remove duplicate or
            inappropriate entries before starting.
          </p>
        </div>

        {roster.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" aria-hidden="true" />}
            title="Waiting for participants"
            description="Share the joining QR code or link above. Registered players will appear here live."
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="visually-hidden">Private lobby participant roster</caption>
              <thead>
                <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                  <th scope="col" className="px-4 py-3">Player ID</th>
                  <th scope="col" className="px-4 py-3">Display Name</th>
                  <th scope="col" className="px-4 py-3">Joined</th>
                  <th scope="col" className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {roster.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-mono font-bold tracking-wider">
                      {p.player_code}
                    </td>
                    <td className="px-4 py-3 font-medium">{p.display_name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[var(--color-text-muted)] tabular-nums">
                      {formatClockTime(p.joined_at)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setPlayerToRemove(p)}
                        aria-label={`Remove ${p.display_name} (${p.player_code})`}
                        className="inline-flex min-h-10 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmStartOpen}
        onCancel={() => setConfirmStartOpen(false)}
        onConfirm={() => void handleConfirmStart()}
        title="Start Bingo Game?"
        description={startWarning}
        confirmLabel="Start Game"
        loading={busy}
      />

      <ConfirmDialog
        open={Boolean(playerToRemove)}
        onCancel={() => setPlayerToRemove(null)}
        onConfirm={() => void handleConfirmRemove()}
        title="Remove Participant?"
        description={
          playerToRemove
            ? `Remove ${playerToRemove.display_name} (${playerToRemove.player_code}) from the lobby?`
            : ''
        }
        confirmLabel="Remove"
        tone="danger"
        loading={busy}
      />
    </div>
  );
}
