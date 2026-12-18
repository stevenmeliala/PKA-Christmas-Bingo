export type GameStatus = 'draft' | 'lobby' | 'running' | 'ended';

export interface Game {
  id: string;
  title: string;
  status: GameStatus;
  participant_count: number;
  created_by: string;
  created_at: string;
  started_at: string | null;
  ended_at: string | null;
}

export interface Question {
  id: string;
  game_id: string;
  question_text: string;
  position: number;
}

export interface Player {
  id: string;
  game_id: string;
  auth_user_id: string;
  player_code: string;
  display_name: string;
  joined_at: string;
}

export type SignatureRequestStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'cancelled'
  | 'expired';

export interface SignatureRequest {
  id: string;
  game_id: string;
  question_id: string;
  owner_player_id: string;
  owner_player_code: string;
  owner_display_name: string;
  signer_player_id: string;
  signer_player_code: string;
  signer_display_name: string;
  status: SignatureRequestStatus;
  created_at: string;
  expires_at: string;
  responded_at: string | null;
}

export interface Signature {
  id: string;
  game_id: string;
  question_id: string;
  owner_player_id: string;
  signer_player_id: string;
  signer_player_code: string;
  signer_display_name: string;
  signed_at: string;
}

export interface GameResult {
  id: string;
  game_id: string;
  player_id: string;
  player_code: string;
  completed_at: string;
  completed_line_count: number;
  rank: number | null;
}

export interface LeaderboardEntry {
  rank: number | null;
  player_id: string;
  player_code: string;
  display_name: string | null;
  completed_at: string;
  completed_line_count: number;
}

export interface LeaderboardResponse {
  entries: LeaderboardEntry[];
  total_qualifiers: number;
}

export interface RosterPlayer {
  id: string;
  player_code: string;
  display_name: string;
  joined_at: string;
  completed_cells: number;
  completed_lines: number;
  rank: number | null;
  completed_at: string | null;
}

export interface PlayerProgress {
  game: Game;
  player: Player;
  questions: Question[];
  signatures: Signature[];
  requests: SignatureRequest[];
  result: GameResult | null;
  completed_line_count: number;
  server_time: string;
}

export type RpcResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string };

export type BingoLineKind = 'row' | 'col' | 'diag';

export interface BingoLine {
  id: string;
  kind: BingoLineKind;
  label: string;
  positions: readonly [number, number, number];
}

export interface BingoLineResult {
  completedLines: BingoLine[];
  lineCount: number;
  completedCellCount: number;
  isWinner: boolean;
  winningPositions: Set<number>;
}
