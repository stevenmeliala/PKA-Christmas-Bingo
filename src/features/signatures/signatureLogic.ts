import type { GameStatus, Player, Signature, SignatureRequest } from '../../types/domain';
import { isValidPlayerCode, normalizePlayerCode } from '../../utils/playerCode';

export const SIGNATURE_TTL_SECONDS = 60;
export const MAX_REQUESTS_PER_MINUTE = 10;
export const MAX_ACTIVE_OUTGOING = 5;

export interface RequestValidationResult {
  valid: boolean;
  code?: string;
  message?: string;
}

export function isRequestExpired(expiresAtIso: string, nowMs: number): boolean {
  const expMs = Date.parse(expiresAtIso);
  if (Number.isNaN(expMs)) {
    return true;
  }
  return nowMs >= expMs;
}

export function validateSignatureRequest(params: {
  gameStatus: GameStatus;
  ownerPlayer: Player;
  signerCodeRaw: string;
  knownPlayersByCode?: ReadonlyMap<string, Player>;
  questionBelongsToGame: boolean;
  existingSignatures: readonly Signature[];
  questionId: string;
  outgoingRequests: readonly SignatureRequest[];
  nowMs: number;
}): RequestValidationResult {
  const {
    gameStatus,
    ownerPlayer,
    signerCodeRaw,
    knownPlayersByCode,
    questionBelongsToGame,
    existingSignatures,
    questionId,
    outgoingRequests,
    nowMs,
  } = params;

  if (gameStatus === 'ended') {
    return { valid: false, code: 'GAME_ENDED', message: 'The game has already ended.' };
  }
  if (gameStatus !== 'running') {
    return { valid: false, code: 'GAME_NOT_RUNNING', message: 'The game is not running yet.' };
  }
  if (!questionBelongsToGame) {
    return {
      valid: false,
      code: 'QUESTION_NOT_FOUND',
      message: 'Question does not belong to this game.',
    };
  }

  const normalizedCode = normalizePlayerCode(signerCodeRaw);
  if (!isValidPlayerCode(normalizedCode)) {
    return {
      valid: false,
      code: 'INVALID_INPUT',
      message: 'Enter a valid 4-digit Player ID (e.g. 4829).',
    };
  }

  if (normalizedCode === ownerPlayer.player_code) {
    return {
      valid: false,
      code: 'CANNOT_SIGN_OWN_CARD',
      message: 'You cannot sign your own Bingo cell.',
    };
  }

  if (knownPlayersByCode && !knownPlayersByCode.has(normalizedCode)) {
    return {
      valid: false,
      code: 'PLAYER_NOT_FOUND',
      message: 'No participant with that Player ID was found in this game.',
    };
  }

  const alreadySigned = existingSignatures.some(
    (s) => s.question_id === questionId && s.owner_player_id === ownerPlayer.id,
  );
  if (alreadySigned) {
    return {
      valid: false,
      code: 'CELL_ALREADY_SIGNED',
      message: 'This Bingo cell is already completed.',
    };
  }

  const signerAlreadyUsed = existingSignatures.some(
    (s) => s.owner_player_id === ownerPlayer.id && s.signer_player_code === normalizedCode,
  );
  if (signerAlreadyUsed) {
    return {
      valid: false,
      code: 'SIGNER_ALREADY_USED',
      message: 'This person has already signed a square on your board. Ask someone else!',
    };
  }

  const activeOutgoing = outgoingRequests.filter(
    (r) =>
      r.owner_player_id === ownerPlayer.id &&
      r.status === 'pending' &&
      !isRequestExpired(r.expires_at, nowMs),
  );

  if (activeOutgoing.length >= MAX_ACTIVE_OUTGOING) {
    return {
      valid: false,
      code: 'RATE_LIMITED',
      message: `You can have at most ${MAX_ACTIVE_OUTGOING} pending outgoing requests at once.`,
    };
  }

  const oneMinuteAgo = nowMs - 60_000;
  const recentCount = outgoingRequests.filter(
    (r) => r.owner_player_id === ownerPlayer.id && Date.parse(r.created_at) > oneMinuteAgo,
  ).length;
  if (recentCount >= MAX_REQUESTS_PER_MINUTE) {
    return {
      valid: false,
      code: 'RATE_LIMITED',
      message: 'Too many requests sent in the last minute. Please wait a moment.',
    };
  }

  const duplicate = activeOutgoing.some(
    (r) => r.question_id === questionId && r.signer_player_code === normalizedCode,
  );
  if (duplicate) {
    return {
      valid: false,
      code: 'DUPLICATE_REQUEST',
      message: 'A pending request to that player for this square already exists.',
    };
  }

  return { valid: true };
}

export function validateRequestTransition(params: {
  request: SignatureRequest;
  actorPlayerId: string;
  action: 'approve' | 'reject' | 'cancel';
  gameStatus: GameStatus;
  existingSignatures: readonly Signature[];
  nowMs: number;
}): RequestValidationResult {
  const { request, actorPlayerId, action, gameStatus, existingSignatures, nowMs } = params;

  if (action === 'approve' || action === 'reject') {
    if (request.signer_player_id !== actorPlayerId) {
      return {
        valid: false,
        code: 'UNAUTHORIZED',
        message: 'Only the requested signer can respond to this request.',
      };
    }
  } else if (action === 'cancel') {
    if (request.owner_player_id !== actorPlayerId) {
      return {
        valid: false,
        code: 'UNAUTHORIZED',
        message: 'Only the requester can cancel this request.',
      };
    }
  }

  if (action === 'approve') {
    if (gameStatus === 'ended') {
      return { valid: false, code: 'GAME_ENDED', message: 'Cannot approve after game ends.' };
    }
    if (gameStatus !== 'running') {
      return { valid: false, code: 'GAME_NOT_RUNNING', message: 'Game is not running.' };
    }
    if (request.owner_player_id === request.signer_player_id) {
      return {
        valid: false,
        code: 'CANNOT_SIGN_OWN_CARD',
        message: 'Cannot sign your own Bingo cell.',
      };
    }
  }

  if (request.status !== 'pending') {
    return {
      valid: false,
      code: 'REQUEST_ALREADY_PROCESSED',
      message: `Request has already been ${request.status}.`,
    };
  }

  if (isRequestExpired(request.expires_at, nowMs)) {
    return {
      valid: false,
      code: 'REQUEST_EXPIRED',
      message: 'This signature request has expired.',
    };
  }

  if (action === 'approve') {
    const alreadySigned = existingSignatures.some(
      (s) =>
        s.game_id === request.game_id &&
        s.question_id === request.question_id &&
        s.owner_player_id === request.owner_player_id,
    );
    if (alreadySigned) {
      return {
        valid: false,
        code: 'CELL_ALREADY_SIGNED',
        message: 'This Bingo cell has already been signed.',
      };
    }

    const signerAlreadyUsed = existingSignatures.some(
      (s) =>
        s.game_id === request.game_id &&
        s.owner_player_id === request.owner_player_id &&
        s.signer_player_id === request.signer_player_id,
    );
    if (signerAlreadyUsed) {
      return {
        valid: false,
        code: 'SIGNER_ALREADY_USED',
        message: "You have already signed a square on this person's board.",
      };
    }
  }

  return { valid: true };
}

export interface PartitionedRequests {
  incomingPending: SignatureRequest[];
  outgoingPending: SignatureRequest[];
  history: SignatureRequest[];
}

export function partitionRequests(
  requests: readonly SignatureRequest[],
  playerId: string,
  nowMs: number,
): PartitionedRequests {
  const incomingPending: SignatureRequest[] = [];
  const outgoingPending: SignatureRequest[] = [];
  const history: SignatureRequest[] = [];

  const sorted = [...requests].sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
  );

  for (const req of sorted) {
    const effectiveStatus =
      req.status === 'pending' && isRequestExpired(req.expires_at, nowMs)
        ? 'expired'
        : req.status;

    const normalized =
      effectiveStatus === req.status ? req : { ...req, status: effectiveStatus };

    if (normalized.status === 'pending') {
      if (normalized.signer_player_id === playerId) {
        incomingPending.push(normalized);
      } else if (normalized.owner_player_id === playerId) {
        outgoingPending.push(normalized);
      }
    } else {
      history.push(normalized);
    }
  }

  return { incomingPending, outgoingPending, history };
}
