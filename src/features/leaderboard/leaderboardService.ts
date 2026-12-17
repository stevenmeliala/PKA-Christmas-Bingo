import type { SupabaseClient } from '@supabase/supabase-js';
import { unwrapRpc } from '../../lib/errors';
import { requireSupabase } from '../../lib/supabase';
import type { LeaderboardResponse, RpcResult } from '../../types/domain';

export async function getGameLeaderboard(
  gameId: string,
  client: SupabaseClient = requireSupabase(),
): Promise<LeaderboardResponse> {
  const { data, error } = await client.rpc('get_game_leaderboard', {
    p_game_id: gameId,
  });

  return unwrapRpc<LeaderboardResponse>(
    data as RpcResult<LeaderboardResponse> | null,
    error,
  );
}
