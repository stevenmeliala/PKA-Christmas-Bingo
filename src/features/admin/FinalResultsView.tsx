import { Link } from 'react-router-dom';
import { Download, Maximize2, Trophy } from 'lucide-react';
import type { Game, LeaderboardEntry, RosterPlayer } from '../../types/domain';
import { buildResultsCsv, downloadCsv } from '../../utils/csv';
import { formatClockTime, formatElapsed } from '../../utils/time';
import { LeaderboardTable } from '../leaderboard/LeaderboardTable';

interface FinalResultsViewProps {
  game: Game;
  leaderboard: LeaderboardEntry[];
  roster: readonly RosterPlayer[];
  totalQualifiers: number;
}

export function FinalResultsView({
  game,
  leaderboard,
  roster,
  totalQualifiers,
}: FinalResultsViewProps) {
  const handleExportCsv = () => {
    const csv = buildResultsCsv(game, leaderboard, [...roster]);
    const slug = game.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'bingo';
    downloadCsv(`${slug}-results.csv`, csv);
  };

  return (
    <div className="space-y-6">
      <div className="festive-card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]">
            <Trophy className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold">Final Game Results</h2>
            <p className="text-xs text-[var(--color-text-muted)]">
              {game.ended_at
                ? `Ended at ${formatClockTime(game.ended_at)} · Duration ${formatElapsed(game.started_at, game.ended_at)}`
                : 'Game completed'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to={`/admin/games/${game.id}/leaderboard`}
            target="_blank"
            rel="noreferrer"
            className="btn-secondary inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm"
          >
            <Maximize2 className="h-4 w-4 text-[var(--color-primary-text)]" aria-hidden="true" />
            <span>Open Leaderboard Screen</span>
          </Link>

          <button
            type="button"
            onClick={handleExportCsv}
            className="btn-primary inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 py-2.5 text-sm"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <section aria-labelledby="final-admin-lb" className="space-y-3">
        <h3 id="final-admin-lb" className="font-display text-base font-bold">
          Final Top 5 Winners (with Names)
        </h3>
        <LeaderboardTable
          entries={leaderboard}
          startedAt={game.started_at}
          showRealNames
          totalQualifiers={totalQualifiers}
        />
      </section>

      <section aria-labelledby="final-roster" className="space-y-3">
        <h3 id="final-roster" className="font-display text-base font-bold">
          Complete Participant Standings ({roster.length})
        </h3>
        <div className="festive-card overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="visually-hidden">Final standings for all participants</caption>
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
