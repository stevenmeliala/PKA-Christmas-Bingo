import { useCallback, useEffect, useState } from 'react';
import { getGameLeaderboard } from '../features/leaderboard/leaderboardService';
import { getErrorMessage } from '../lib/errors';
import { isSupabaseConfigured } from '../lib/supabase';
import type { LeaderboardEntry } from '../types/domain';

export function useLeaderboard(gameId: string | undefined, enabled = true) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [totalQualifiers, setTotalQualifiers] = useState(0);
  const [loading, setLoading] = useState(Boolean(gameId && enabled && isSupabaseConfigured));
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!gameId || !enabled || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await getGameLeaderboard(gameId);
      setEntries(res.entries ?? []);
      setTotalQualifiers(res.total_qualifiers ?? 0);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [gameId, enabled]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return {
    entries,
    totalQualifiers,
    loading,
    error,
    refresh,
  };
}
