import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Clock, Maximize2, Square, Trophy, Users } from 'lucide-react';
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
  const [ending, setEnding] = useState(false);
  const nowMs = useCountdown(game.status === 'running', 1000);

  const handleEnd = async () => {
    setEnding(true);
    try {
      await onEndGame();
    } finally {
      setEnding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="festive-card p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text-muted)]">
            <Clock className="h-4 w-4 text-[var(--color-primary-text)]" aria-hidden="true" />
            <span>Elapsed</span>
          </div>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
            {formatElapsed(game.started_at, new Date(nowMs).toISOString())}
          </p>
        </div>

        <div className="festive-card p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text-muted)]">
            <Users className="h-4 w-4 text-[var(--color-primary-text)]" aria-hidden="true" />
            <span>Players</span>
          </div>
          <p className="mt-1 text-2xl font-bold tabular-nums">{roster.length}</p>
        </div>

        <div className="festive-card p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text-muted)]">
            <Trophy className="h-4 w-4 text-[var(--color-accent-text)]" aria-hidden="true" />
            <span>Top 5 Filled</span>
          </div>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {Math.min(5, leaderboard.length)} / 5
          </p>
        </div>

        <div className="festive-card p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text-muted)]">
            <Award className="h-4 w-4 text-[var(--color-accent-text)]" aria-hidden="true" />
            <span>3+ Line Finishers</span>
          </div>
          <p className="mt-1 text-2xl font-bold tabular-nums">{totalQualifiers}</p>
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <Link
          to={`/admin/games/${game.id}/leaderboard`}
          target="_blank"
          rel="noreferrer"
          className="btn-secondary inline-flex min-h-12 items-center gap-2 rounded-2xl px-5 py-2.5 text-sm"
        >
          <Maximize2 className="h-4 w-4 text-[var(--color-primary-text)]" aria-hidden="true" />
          <span>Open Leaderboard Screen</span>
        </Link>
        <button
          type="button"
          disabled={ending}
          onClick={() => void handleEnd()}
          className="btn-destructive inline-flex min-h-12 items-center gap-2 rounded-2xl px-5 py-2.5 text-sm"
        >
          <Square className="h-4 w-4" aria-hidden="true" />
          <span>{ending ? 'Ending...' : 'End Game'}</span>
        </button>
      </div>

      <section aria-labelledby="admin-live-lb" className="space-y-3">
        <h2 id="admin-live-lb" className="font-display text-base font-bold">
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
        <h2 id="admin-progress-table" className="font-display text-base font-bold">
          All Participants Progress ({roster.length})
        </h2>
        <div className="festive-card overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="visually-hidden">Live participant progress</caption>
            <thead>
              <tr className="border-b border-[var(--color-border)] bg-[var(--color-primary-soft)]/70 text-xs font-bold uppercase tracking-wide text-[var(--color-primary-text)]">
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
                  <td className="px-4 py-2.5 tabular-nums">{p.completed_cells} / 9</td>
                  <td className="px-4 py-2.5 tabular-nums">{p.completed_lines}</td>
                  <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                    {p.rank ? `#${p.rank}` : p.completed_lines >= 3 ? 'Qualified' : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
