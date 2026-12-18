import { describe, expect, it } from 'bun:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  createGame,
  endGame,
  openGameLobby,
  saveGameQuestions,
  startGame,
} from '../src/features/admin/adminService';
import { getPlayerProgress, joinGame } from '../src/features/bingo/gameService';
import { getGameLeaderboard } from '../src/features/leaderboard/leaderboardService';
import {
  approveSignatureRequest,
  createSignatureRequest,
} from '../src/features/signatures/signatureService';
import type { Game, LeaderboardEntry, Player, Question, Signature, SignatureRequest } from '../src/types/domain';

function createInMemorySupabaseStub() {
  let currentUid = 'admin-1';
  let currentIsAdmin = true;
  let seq = 0;
  const nextId = (prefix: string) => `${prefix}-${++seq}`;

  const games = new Map<string, Game>();
  const questions = new Map<string, Question[]>();
  const players = new Map<string, Player>();
  const requests = new Map<string, SignatureRequest>();
  const signatures: Signature[] = [];
  const results: Array<{
    player_id: string;
    player_code: string;
    completed_at: string;
    completed_line_count: number;
    rank: number | null;
    game_id: string;
  }> = [];

  const client = {
    async rpc(fn: string, args: Record<string, unknown>) {
      if (fn === 'create_game') {
        if (!currentIsAdmin) {
          return { data: { ok: false, code: 'UNAUTHORIZED', message: 'Admin only' }, error: null };
        }
        const game: Game = {
          id: nextId('game'),
          title: String(args.p_title),
          status: 'draft',
          participant_count: 0,
          created_by: currentUid,
          created_at: '2026-12-17T10:00:00.000Z',
          started_at: null,
          ended_at: null,
        };
        games.set(game.id, game);
        return { data: { ok: true, data: game }, error: null };
      }

      if (fn === 'save_game_questions') {
        const gameId = String(args.p_game_id);
        const game = games.get(gameId);
        if (!game || !currentIsAdmin) {
          return { data: { ok: false, code: 'UNAUTHORIZED', message: 'Unauthorized' }, error: null };
        }
        if (game.status !== 'draft' && game.status !== 'lobby') {
          return {
            data: { ok: false, code: 'GAME_ALREADY_STARTED', message: 'Locked' },
            error: null,
          };
        }
        const texts = args.p_questions as string[];
        const list: Question[] = texts.map((t, idx) => ({
          id: nextId('q'),
          game_id: gameId,
          question_text: t,
          position: idx,
        }));
        questions.set(gameId, list);
        return { data: { ok: true, data: list }, error: null };
      }

      if (fn === 'open_game_lobby') {
        const game = games.get(String(args.p_game_id));
        if (!game || !currentIsAdmin) {
          return { data: { ok: false, code: 'UNAUTHORIZED', message: 'Unauthorized' }, error: null };
        }
        game.status = 'lobby';
        return { data: { ok: true, data: { ...game } }, error: null };
      }

      if (fn === 'join_game') {
        const gameId = String(args.p_game_id);
        const game = games.get(gameId);
        const existing = [...players.values()].find(
          (p) => p.game_id === gameId && p.auth_user_id === currentUid,
        );
        if (existing) {
          return { data: { ok: true, data: existing }, error: null };
        }
        if (!game) {
          return { data: { ok: false, code: 'GAME_NOT_FOUND', message: 'Missing' }, error: null };
        }
        if (game.status !== 'lobby') {
          return {
            data: { ok: false, code: 'GAME_ALREADY_STARTED', message: 'Closed' },
            error: null,
          };
        }
        const player: Player = {
          id: nextId('player'),
          game_id: gameId,
          auth_user_id: currentUid,
          player_code: String(1000 + seq),
          display_name: String(args.p_display_name),
          joined_at: '2026-12-17T10:05:00.000Z',
        };
        players.set(player.id, player);
        game.participant_count += 1;
        return { data: { ok: true, data: player }, error: null };
      }

      if (fn === 'start_game') {
        const game = games.get(String(args.p_game_id));
        if (!game || !currentIsAdmin) {
          return { data: { ok: false, code: 'UNAUTHORIZED', message: 'Unauthorized' }, error: null };
        }
        game.status = 'running';
        game.started_at = '2026-12-17T10:10:00.000Z';
        return { data: { ok: true, data: { ...game } }, error: null };
      }

      if (fn === 'get_player_progress') {
        const gameId = String(args.p_game_id);
        const game = games.get(gameId)!;
        const player = [...players.values()].find(
          (p) => p.game_id === gameId && p.auth_user_id === currentUid,
        );
        if (!player) {
          return { data: { ok: false, code: 'PLAYER_NOT_FOUND', message: 'Missing' }, error: null };
        }
        return {
          data: {
            ok: true,
            data: {
              game: { ...game },
              player,
              questions: game.status === 'running' || game.status === 'ended' ? (questions.get(gameId) ?? []) : [],
              signatures: signatures.filter((s) => s.owner_player_id === player.id),
              requests: [...requests.values()].filter(
                (r) => r.owner_player_id === player.id || r.signer_player_id === player.id,
              ),
              result: null,
              completed_line_count: 0,
              server_time: '2026-12-17T10:11:00.000Z',
            },
          },
          error: null,
        };
      }

      if (fn === 'create_signature_request') {
        const gameId = String(args.p_game_id);
        const game = games.get(gameId)!;
        if (game.status !== 'running') {
          return { data: { ok: false, code: 'GAME_ENDED', message: 'Ended' }, error: null };
        }
        const owner = [...players.values()].find(
          (p) => p.game_id === gameId && p.auth_user_id === currentUid,
        )!;
        const signer = [...players.values()].find(
          (p) => p.game_id === gameId && p.player_code === args.p_signer_code,
        )!;
        const req: SignatureRequest = {
          id: nextId('req'),
          game_id: gameId,
          question_id: String(args.p_question_id),
          owner_player_id: owner.id,
          owner_player_code: owner.player_code,
          owner_display_name: owner.display_name,
          signer_player_id: signer.id,
          signer_player_code: signer.player_code,
          signer_display_name: signer.display_name,
          status: 'pending',
          created_at: '2026-12-17T10:12:00.000Z',
          expires_at: '2026-12-17T10:13:00.000Z',
          responded_at: null,
        };
        requests.set(req.id, req);
        return { data: { ok: true, data: req }, error: null };
      }

      if (fn === 'approve_signature_request') {
        const req = requests.get(String(args.p_request_id))!;
        req.status = 'approved';
        const sig: Signature = {
          id: nextId('sig'),
          game_id: req.game_id,
          question_id: req.question_id,
          owner_player_id: req.owner_player_id,
          signer_player_id: req.signer_player_id,
          signer_player_code: req.signer_player_code,
          signer_display_name: req.signer_display_name,
          signed_at: '2026-12-17T10:12:15.000Z',
        };
        signatures.push(sig);
        return {
          data: {
            ok: true,
            data: { signature: sig, completed_line_count: 0, rank: null, is_winner: false },
          },
          error: null,
        };
      }

      if (fn === 'end_game') {
        const gameId = String(args.p_game_id);
        const game = games.get(gameId)!;
        if (!currentIsAdmin) {
          return { data: { ok: false, code: 'UNAUTHORIZED', message: 'Unauthorized' }, error: null };
        }
        game.status = 'ended';
        game.ended_at = '2026-12-17T10:25:00.000Z';
        for (const req of requests.values()) {
          if (req.game_id === gameId && req.status === 'pending') {
            req.status = 'rejected';
          }
        }
        const lb: LeaderboardEntry[] = results
          .filter((r) => r.game_id === gameId && r.rank !== null)
          .slice(0, 5)
          .map((r) => ({
            rank: r.rank,
            player_id: r.player_id,
            player_code: r.player_code,
            display_name: currentIsAdmin ? (players.get(r.player_id)?.display_name ?? null) : null,
            completed_at: r.completed_at,
            completed_line_count: r.completed_line_count,
          }));
        return { data: { ok: true, data: { game: { ...game }, leaderboard: lb } }, error: null };
      }

      if (fn === 'get_game_leaderboard') {
        const gameId = String(args.p_game_id);
        const lb: LeaderboardEntry[] = results
          .filter((r) => r.game_id === gameId && r.rank !== null)
          .slice(0, 5)
          .map((r) => ({
            rank: r.rank,
            player_id: r.player_id,
            player_code: r.player_code,
            display_name: currentIsAdmin ? (players.get(r.player_id)?.display_name ?? null) : null,
            completed_at: r.completed_at,
            completed_line_count: r.completed_line_count,
          }));
        return { data: { ok: true, data: { entries: lb, total_qualifiers: lb.length } }, error: null };
      }

      throw new Error(`Unexpected RPC: ${fn}`);
    },
  };

  return {
    client: client as unknown as SupabaseClient,
    setActor(uid: string, admin: boolean) {
      currentUid = uid;
      currentIsAdmin = admin;
    },
  };
}

describe('Game Lifecycle end-to-end service flow', () => {
  it('supports create -> lobby -> join (with idempotent reconnect) -> start -> prevent late join -> signatures -> end -> top 5', async () => {
    const env = createInMemorySupabaseStub();

    // Non-admin blocked from creating a game
    env.setActor('anon-1', false);
    await expect(createGame('Hack Game', env.client)).rejects.toThrow();

    // Admin creates game and opens lobby
    env.setActor('admin-1', true);
    const game = await createGame('Holiday Party Bingo', env.client);
    expect(game.status).toBe('draft');

    const qs = Array.from({ length: 9 }, (_, i) => `Question ${i + 1}`);
    const saved = await saveGameQuestions(game.id, qs, env.client);
    expect(saved).toHaveLength(9);

    const lobbyGame = await openGameLobby(game.id, env.client);
    expect(lobbyGame.status).toBe('lobby');

    // Players join
    env.setActor('anon-alice', false);
    const alice = await joinGame(game.id, 'Alice', env.client);
    const aliceReconnect = await joinGame(game.id, 'Alice Again', env.client);
    expect(aliceReconnect.id).toBe(alice.id);
    expect(aliceReconnect.player_code).toBe(alice.player_code);

    env.setActor('anon-bob', false);
    const bob = await joinGame(game.id, 'Bob', env.client);
    expect(bob.player_code).not.toBe(alice.player_code);

    // Admin starts game
    env.setActor('admin-1', true);
    const running = await startGame(game.id, env.client);
    expect(running.status).toBe('running');

    // Late join prevented
    env.setActor('anon-late', false);
    await expect(joinGame(game.id, 'Late Person', env.client)).rejects.toThrow(
      /already started/i,
    );

    // Reconnect restores state for registered player
    env.setActor('anon-alice', false);
    const restored = await getPlayerProgress(game.id, env.client);
    expect(restored.player.id).toBe(alice.id);
    expect(restored.questions).toHaveLength(9);

    // Signature request & approval
    const req = await createSignatureRequest(game.id, saved[0]!.id, bob.player_code, env.client);
    env.setActor('anon-bob', false);
    const approved = await approveSignatureRequest(req.id, env.client);
    expect(approved.signature.owner_player_id).toBe(alice.id);

    // End game & check leaderboard
    env.setActor('admin-1', true);
    const ended = await endGame(game.id, env.client);
    expect(ended.game.status).toBe('ended');

    env.setActor('anon-alice', false);
    const lb = await getGameLeaderboard(game.id, env.client);
    expect(lb.entries).toEqual([]);
  });
});
