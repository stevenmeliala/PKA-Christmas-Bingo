import { useState } from 'react';
import { Play, Trash2, Users } from 'lucide-react';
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
  const [starting, setStarting] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const handleStart = async () => {
    setStarting(true);
    try {
      await onStartGame();
    } finally {
      setStarting(false);
    }
  };

  const handleRemove = async (playerId: string) => {
    setRemovingId(playerId);
    try {
      await onRemovePlayer(playerId);
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <QrCodeCard gameId={game.id} gameTitle={game.title} />

      <section className="festive-card p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]">
              <Users className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-text-muted)]">
                Registered Participants
              </p>
              <p className="text-2xl font-extrabold tabular-nums">
                {game.participant_count}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={starting || game.status !== 'lobby' || questionCount !== 9}
            onClick={() => void handleStart()}
            className="btn-primary inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-6 py-3 text-sm"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>{starting ? 'Starting...' : 'Start Game Now'}</span>
          </button>
        </div>
      </section>

      <section aria-labelledby="roster-heading" className="space-y-3">
        <div>
          <h2 id="roster-heading" className="font-display text-base font-bold">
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
          <div className="festive-card overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="visually-hidden">Private lobby participant roster</caption>
              <thead>
                <tr className="border-b border-[var(--color-border)] bg-[var(--color-primary-soft)]/70 text-xs font-bold uppercase tracking-wide text-[var(--color-primary-text)]">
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
                        disabled={removingId === p.id || starting}
                        onClick={() => void handleRemove(p.id)}
                        aria-label={`Remove ${p.display_name} (${p.player_code})`}
                        className="btn-destructive-soft inline-flex min-h-10 items-center gap-1 px-3 py-1.5 text-xs"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{removingId === p.id ? 'Removing...' : 'Remove'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
