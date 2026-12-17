import type { SupabaseClient } from '@supabase/supabase-js';
import { unwrapRpc } from '../../lib/errors';
import { requireSupabase } from '../../lib/supabase';
import type {
  Game,
  LeaderboardEntry,
  Question,
  RosterPlayer,
  RpcResult,
} from '../../types/domain';

export async function listAdminGames(
  client: SupabaseClient = requireSupabase(),
): Promise<Game[]> {
  const { data, error } = await client
    .from('games')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }
  return (data as Game[] | null) ?? [];
}

export async function getAdminGame(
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

export async function getAdminGameQuestions(
  gameId: string,
  client: SupabaseClient = requireSupabase(),
): Promise<Question[]> {
  const { data, error } = await client
    .from('questions')
    .select('*')
    .eq('game_id', gameId)
    .order('position', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }
  return (data as Question[] | null) ?? [];
}

export async function createGame(
  title: string,
  client: SupabaseClient = requireSupabase(),
): Promise<Game> {
  const { data, error } = await client.rpc('create_game', { p_title: title });
  return unwrapRpc<Game>(data as RpcResult<Game> | null, error);
}

export async function updateGameTitle(
  gameId: string,
  title: string,
  client: SupabaseClient = requireSupabase(),
): Promise<Game> {
  const { data, error } = await client.rpc('update_game_title', {
    p_game_id: gameId,
    p_title: title,
  });
  return unwrapRpc<Game>(data as RpcResult<Game> | null, error);
}

export async function saveGameQuestions(
  gameId: string,
  questions: string[],
  client: SupabaseClient = requireSupabase(),
): Promise<Question[]> {
  const { data, error } = await client.rpc('save_game_questions', {
    p_game_id: gameId,
    p_questions: questions,
  });
  return unwrapRpc<Question[]>(data as RpcResult<Question[]> | null, error);
}

export async function openGameLobby(
  gameId: string,
  client: SupabaseClient = requireSupabase(),
): Promise<Game> {
  const { data, error } = await client.rpc('open_game_lobby', {
    p_game_id: gameId,
  });
  return unwrapRpc<Game>(data as RpcResult<Game> | null, error);
}

export async function startGame(
  gameId: string,
  client: SupabaseClient = requireSupabase(),
): Promise<Game> {
  const { data, error } = await client.rpc('start_game', {
    p_game_id: gameId,
  });
  return unwrapRpc<Game>(data as RpcResult<Game> | null, error);
}

export async function endGame(
  gameId: string,
  client: SupabaseClient = requireSupabase(),
): Promise<{ game: Game; leaderboard: LeaderboardEntry[] }> {
  const { data, error } = await client.rpc('end_game', {
    p_game_id: gameId,
  });
  return unwrapRpc<{ game: Game; leaderboard: LeaderboardEntry[] }>(
    data as RpcResult<{ game: Game; leaderboard: LeaderboardEntry[] }> | null,
    error,
  );
}

export async function removePlayer(
  gameId: string,
  playerId: string,
  client: SupabaseClient = requireSupabase(),
): Promise<{ removed_player_id: string }> {
  const { data, error } = await client.rpc('remove_player', {
    p_game_id: gameId,
    p_player_id: playerId,
  });
  return unwrapRpc<{ removed_player_id: string }>(
    data as RpcResult<{ removed_player_id: string }> | null,
    error,
  );
}

export async function getAdminGameRoster(
  gameId: string,
  client: SupabaseClient = requireSupabase(),
): Promise<RosterPlayer[]> {
  const { data, error } = await client.rpc('get_admin_game_roster', {
    p_game_id: gameId,
  });
  return unwrapRpc<RosterPlayer[]>(data as RpcResult<RosterPlayer[]> | null, error);
}
