import { Award, Trophy } from 'lucide-react';
import { EmptyState } from '../../components/EmptyState';
import type { LeaderboardEntry } from '../../types/domain';
import { cn } from '../../utils/cn';
import { formatClockTime, formatElapsed } from '../../utils/time';

interface LeaderboardTableProps {
  entries: LeaderboardEntry[];
  startedAt: string | null;
  currentPlayerId?: string;
  showRealNames?: boolean;
  totalQualifiers?: number;
  caption?: string;
}

export function LeaderboardTable({
  entries,
  startedAt,
  currentPlayerId,
  showRealNames = false,
  totalQualifiers,
  caption = 'Top 5 players to complete at least 4 Bingo lines',
}: LeaderboardTableProps) {
  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<Trophy className="h-5 w-5" aria-hidden="true" />}
        title="No winners yet"
        description="The first five participants to complete at least 4 different Bingo lines will appear here."
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="visually-hidden">{caption}</caption>
          <thead>
            <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
              <th scope="col" className="px-4 py-3">Rank</th>
              <th scope="col" className="px-4 py-3">Player ID</th>
              {showRealNames ? (
                <th scope="col" className="px-4 py-3">Name</th>
              ) : null}
              <th scope="col" className="px-4 py-3">Lines</th>
              <th scope="col" className="px-4 py-3 text-right">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {entries.map((entry, idx) => {
              const rank = entry.rank ?? idx + 1;
              const isYou = Boolean(currentPlayerId && entry.player_id === currentPlayerId);
              return (
                <tr
                  key={entry.player_id}
                  className={cn(
                    isYou && 'bg-[var(--color-primary-soft)]/70 font-semibold',
                  )}
                >
                  <td className="px-4 py-3 tabular-nums">
                    <span
                      className={cn(
                        'inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold',
                        rank === 1 && 'bg-amber-400 text-stone-950',
                        rank === 2 && 'bg-stone-300 text-stone-950',
                        rank === 3 && 'bg-amber-700 text-white',
                        rank > 3 && 'bg-[var(--color-surface-muted)] text-[var(--color-text)]',
                      )}
                    >
                      {rank}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold tracking-wider">
                    <span>{entry.player_code}</span>
                    {isYou ? (
                      <span className="ml-2 rounded-full bg-[var(--color-primary)] px-2 py-0.5 font-sans text-[11px] font-semibold text-white">
                        You
                      </span>
                    ) : null}
                  </td>
                  {showRealNames ? (
                    <td className="px-4 py-3">{entry.display_name ?? '—'}</td>
                  ) : null}
                  <td className="px-4 py-3 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Award className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
                      {entry.completed_line_count}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                    <div>{formatElapsed(startedAt, entry.completed_at)}</div>
                    {showRealNames ? (
                      <div className="text-[11px] text-[var(--color-text-muted)]">
                        {formatClockTime(entry.completed_at)}
                      </div>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {typeof totalQualifiers === 'number' && totalQualifiers > entries.length ? (
        <p className="text-center text-xs text-[var(--color-text-muted)]">
          Showing the top {entries.length} of {totalQualifiers} qualifying participants.
        </p>
      ) : null}
    </div>
  );
}
