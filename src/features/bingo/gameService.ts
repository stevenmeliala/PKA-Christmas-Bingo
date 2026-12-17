import type { SupabaseClient } from '@supabase/supabase-js';
import { unwrapRpc } from '../../lib/errors';
import { requireSupabase } from '../../lib/supabase';
import type { Game, Player, PlayerProgress, RpcResult } from '../../types/domain';

export async function fetchPublicGame(
  gameId: string,
  client: SupabaseClient = requireSupabase(),
): Promise<Game | null> {
  const { data, error } = await client
    .from('games')
    .select('*')
    .eq('id', gameId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  return (data as Game | null) ?? null;
}

export async function joinGame(
  gameId: string,
  displayName: string,
  client: SupabaseClient = requireSupabase(),
): Promise<Player> {
  const { data, error } = await client.rpc('join_game', {
    p_game_id: gameId,
    p_display_name: displayName,
  });

  return unwrapRpc<Player>(data as RpcResult<Player> | null, error);
}

export async function getPlayerProgress(
  gameId: string,
  client: SupabaseClient = requireSupabase(),
): Promise<PlayerProgress> {
  const { data, error } = await client.rpc('get_player_progress', {
    p_game_id: gameId,
  });

  return unwrapRpc<PlayerProgress>(data as RpcResult<PlayerProgress> | null, error);
}
