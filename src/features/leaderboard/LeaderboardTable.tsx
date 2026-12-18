import { Award, Crown, Trophy } from 'lucide-react';
import { ConfettiBurst } from '../../components/ConfettiBurst';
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
  celebrate?: boolean;
  celebrationIntensity?: 'normal' | 'celebration';
}

export function LeaderboardTable({
  entries,
  startedAt,
  currentPlayerId,
  showRealNames = false,
  totalQualifiers,
  caption = 'Top 5 players to complete at least 3 Bingo lines',
  celebrate = true,
  celebrationIntensity = 'normal',
}: LeaderboardTableProps) {
  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<Trophy className="h-5 w-5" aria-hidden="true" />}
        title="No Christmas Champions yet"
        description="The first five participants to complete at least 3 different Bingo lines will appear here."
      />
    );
  }

  return (
    <div className="space-y-3">
      <ConfettiBurst
        active={celebrate && entries.length > 0}
        triggerKey={entries.map((e) => e.player_id).join(',')}
        intensity={celebrationIntensity}
      />
      <div className="festive-card overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="visually-hidden">{caption}</caption>
          <thead>
            <tr className="border-b border-[var(--color-border)] bg-[var(--color-primary-soft)]/70 text-xs font-bold uppercase tracking-wide text-[var(--color-primary-text)]">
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
                    rank === 1 && 'bg-[var(--color-accent-soft)]/75',
                    isYou && 'bg-[var(--color-primary-soft)]/80 font-semibold',
                  )}
                >
                  <td className="px-4 py-3 tabular-nums">
                    <span
                      className={cn(
                        'inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold',
                        rank === 1 &&
                          'bg-[var(--color-gold)] text-[#1A1405] ring-2 ring-[var(--color-gold)]/40',
                        rank === 2 && 'bg-[#E5E0D5] text-[#1A261E]',
                        rank === 3 && 'bg-[var(--color-burgundy)] text-[#FFFAF0]',
                        rank > 3 && 'bg-[var(--color-surface-muted)] text-[var(--color-text)]',
                      )}
                    >
                      {rank === 1 ? (
                        <Crown className="h-3.5 w-3.5" aria-label="1st place" />
                      ) : (
                        rank
                      )}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono font-bold tracking-wider">
                    <span>{entry.player_code}</span>
                    {isYou ? (
                      <span className="ml-2 rounded-full bg-[var(--color-primary)] px-2 py-0.5 font-sans text-[11px] font-bold text-[#FFFAF0]">
                        You
                      </span>
                    ) : null}
                  </td>
                  {showRealNames ? (
                    <td className="px-4 py-3 font-medium">{entry.display_name ?? '—'}</td>
                  ) : null}
                  <td className="px-4 py-3 tabular-nums">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Award
                        className="h-3.5 w-3.5 text-[var(--color-accent-text)]"
                        aria-hidden="true"
                      />
                      {entry.completed_line_count}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                    <div className="font-semibold">
                      {formatElapsed(startedAt, entry.completed_at)}
                    </div>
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
