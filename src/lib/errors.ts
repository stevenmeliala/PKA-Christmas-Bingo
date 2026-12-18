import type { RpcResult } from '../types/domain';

const ERROR_MESSAGES: Record<string, string> = {
  GAME_NOT_FOUND: 'This game could not be found. Check the link and try again.',
  GAME_NOT_OPEN: 'Registration is not open yet. Ask the host to open the lobby.',
  GAME_ALREADY_STARTED: 'This game has already started. Registration is closed.',
  GAME_ENDED: 'This game has already ended.',
  GAME_NOT_RUNNING: 'The game is not currently active.',
  PLAYER_NOT_FOUND: 'No participant with that Player ID was found in this game.',
  QUESTION_NOT_FOUND: 'That question does not belong to this game.',
  CANNOT_SIGN_OWN_CARD: 'You cannot sign your own Bingo cell.',
  SIGNER_ALREADY_USED: 'This person has already signed a square on your board. Ask someone else!',
  CELL_ALREADY_SIGNED: 'This Bingo square has already been signed.',
  DUPLICATE_REQUEST: 'You already have a pending request to that player for this square.',
  RATE_LIMITED: 'You are sending requests too quickly. Wait a moment or cancel a pending request.',
  REQUEST_EXPIRED: 'This signature request expired after 60 seconds.',
  REQUEST_ALREADY_PROCESSED: 'This request has already been handled.',
  REQUEST_NOT_FOUND: 'That signature request could not be found.',
  UNAUTHORIZED: 'You do not have permission to perform this action.',
  ADMIN_CANNOT_JOIN: 'Admin accounts cannot join as players. Use a separate private browser session.',
  INVALID_INPUT: 'Please check your input and try again.',
  INVALID_STATE: 'That action is not available in the current game phase.',
  CODE_GENERATION_FAILED: 'Could not generate a unique Player ID. Please try again.',
};

export function mapErrorCode(code?: string, fallback?: string): string {
  if (code && code in ERROR_MESSAGES) {
    return ERROR_MESSAGES[code]!;
  }
  return fallback ?? 'Something went wrong. Please try again.';
}

export function unwrapRpc<T>(
  payload: RpcResult<T> | null,
  postgrestError: { message: string } | null,
): T {
  if (postgrestError) {
    throw new Error(postgrestError.message || 'Database request failed.');
  }
  if (!payload) {
    throw new Error('Empty response from server.');
  }
  if (!payload.ok) {
    throw new Error(mapErrorCode(payload.code, payload.message));
  }
  return payload.data;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  return 'An unexpected error occurred.';
}
