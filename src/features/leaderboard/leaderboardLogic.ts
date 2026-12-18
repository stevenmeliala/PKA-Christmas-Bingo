import type { LeaderboardEntry } from '../../types/domain';

export const MAX_WINNERS = 5;

export interface QualifierInput {
  player_id: string;
  player_code: string;
  display_name?: string | null;
  completed_at: string;
  completed_line_count: number;
}

export function sortLeaderboard(entries: readonly LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    const timeDiff = Date.parse(a.completed_at) - Date.parse(b.completed_at);
    if (timeDiff !== 0) {
      return timeDiff;
    }
    if (a.rank !== null && b.rank !== null && a.rank !== b.rank) {
      return a.rank - b.rank;
    }
    return a.player_id.localeCompare(b.player_id);
  });
}

export function rankQualifiers(
  qualifiers: readonly QualifierInput[],
  includeDisplayName = false,
): LeaderboardEntry[] {
  const qualified = qualifiers.filter((q) => q.completed_line_count >= 3);

  const deduped = new Map<string, QualifierInput>();
  for (const item of qualified) {
    const existing = deduped.get(item.player_id);
    if (!existing) {
      deduped.set(item.player_id, item);
    } else {
      // Preserve earliest qualification timestamp; keep highest line count
      const earlier =
        Date.parse(existing.completed_at) <= Date.parse(item.completed_at)
          ? existing.completed_at
          : item.completed_at;
      deduped.set(item.player_id, {
        ...existing,
        completed_at: earlier,
        completed_line_count: Math.max(
          existing.completed_line_count,
          item.completed_line_count,
        ),
      });
    }
  }

  const ordered = [...deduped.values()].sort((a, b) => {
    const timeDiff = Date.parse(a.completed_at) - Date.parse(b.completed_at);
    if (timeDiff !== 0) {
      return timeDiff;
    }
    return a.player_id.localeCompare(b.player_id);
  });

  return ordered.slice(0, MAX_WINNERS).map((item, idx) => ({
    rank: idx + 1,
    player_id: item.player_id,
    player_code: item.player_code,
    display_name: includeDisplayName ? (item.display_name ?? null) : null,
    completed_at: item.completed_at,
    completed_line_count: item.completed_line_count,
  }));
}
