import { useCallback, useEffect, useState } from 'react';
import { fetchPublicGame } from '../features/bingo/gameService';
import { getErrorMessage } from '../lib/errors';
import { isSupabaseConfigured } from '../lib/supabase';
import type { Game } from '../types/domain';

export function useGame(gameId: string | undefined) {
  const [game, setGame] = useState<Game | null>(null);
  const [loading, setLoading] = useState(Boolean(gameId && isSupabaseConfigured));
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!gameId || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await fetchPublicGame(gameId);
      setGame(result);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [gameId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { game, setGame, loading, error, refresh };
}
