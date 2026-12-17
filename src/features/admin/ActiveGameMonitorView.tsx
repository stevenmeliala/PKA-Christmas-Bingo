import { useState } from 'react';
import { Award, Clock, Square, Trophy, Users } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useCountdown } from '../../hooks/useCountdown';
import type { Game, LeaderboardEntry, RosterPlayer } from '../../types/domain';
import { formatElapsed } from '../../utils/time';
import { LeaderboardTable } from '../leaderboard/LeaderboardTable';

interface ActiveGameMonitorViewProps {
  game: Game;
  roster: readonly RosterPlayer[];
  leaderboard: LeaderboardEntry[];
  totalQualifiers: number;
  onEndGame: () => Promise<void>;
}

export function ActiveGameMonitorView({
  game,
  roster,
  leaderboard,
  totalQualifiers,
  onEndGame,
}: ActiveGameMonitorViewProps) {
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [ending, setEnding] = useState(false);
  const nowMs = useCountdown(game.status === 'running', 1000);

  const handleConfirmEnd = async () => {
    setEnding(true);
    try {
      await onEndGame();
      setConfirmEndOpen(false);
    } finally {
      setEnding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <Clock className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
            <span>Elapsed</span>
          </div>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
            {formatElapsed(game.started_at, new Date(nowMs).toISOString())}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <Users className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
            <span>Players</span>
          </div>
          <p className="mt-1 text-2xl font-bold tabular-nums">{roster.length}</p>
        </div>

        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <Trophy className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
            <span>Top 5 Filled</span>
          </div>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {Math.min(5, leaderboard.length)} / 5
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <Award className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
            <span>4+ Line Finishers</span>
          </div>
          <p className="mt-1 text-2xl font-bold tabular-nums">{totalQualifiers}</p>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setConfirmEndOpen(true)}
          className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700"
        >
          <Square className="h-4 w-4" aria-hidden="true" />
          <span>End Game</span>
        </button>
      </div>

      <section aria-labelledby="admin-live-lb" className="space-y-3">
        <h2 id="admin-live-lb" className="text-base font-bold">
          Live Top 5 Leaderboard (Admin View)
        </h2>
        <LeaderboardTable
          entries={leaderboard}
          startedAt={game.started_at}
          showRealNames
          totalQualifiers={totalQualifiers}
        />
      </section>

      <section aria-labelledby="admin-progress-table" className="space-y-3">
        <h2 id="admin-progress-table" className="text-base font-bold">
          All Participants Progress ({roster.length})
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="visually-hidden">Live participant progress</caption>
            <thead>
              <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                <th scope="col" className="px-4 py-3">Player ID</th>
                <th scope="col" className="px-4 py-3">Name</th>
                <th scope="col" className="px-4 py-3">Squares</th>
                <th scope="col" className="px-4 py-3">Lines</th>
                <th scope="col" className="px-4 py-3 text-right">Rank</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {roster.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-2.5 font-mono font-bold tracking-wider">
                    {p.player_code}
                  </td>
                  <td className="px-4 py-2.5">{p.display_name}</td>
                  <td className="px-4 py-2.5 tabular-nums">{p.completed_cells} / 16</td>
                  <td className="px-4 py-2.5 tabular-nums">{p.completed_lines}</td>
                  <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                    {p.rank ? `#${p.rank}` : p.completed_lines >= 4 ? 'Qualified' : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmDialog
        open={confirmEndOpen}
        onCancel={() => setConfirmEndOpen(false)}
        onConfirm={() => void handleConfirmEnd()}
        title="End Bingo Game?"
        description="Ending the game will immediately reject all pending signature requests, freeze everyone's board, and publish the final leaderboard."
        confirmLabel="End Game"
        tone="danger"
        loading={ending}
      />
    </div>
  );
}
