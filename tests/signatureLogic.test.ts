import { describe, expect, it } from 'bun:test';
import {
  MAX_ACTIVE_OUTGOING,
  MAX_REQUESTS_PER_MINUTE,
  partitionRequests,
  validateRequestTransition,
  validateSignatureRequest,
} from '../src/features/signatures/signatureLogic';
import type { Player, Signature, SignatureRequest } from '../src/types/domain';

const NOW = Date.parse('2026-12-17T12:00:00.000Z');

const alice: Player = {
  id: 'p-alice',
  game_id: 'g1',
  auth_user_id: 'u-alice',
  player_code: '4829',
  display_name: 'Alice',
  joined_at: '2026-12-17T11:50:00.000Z',
};

const bob: Player = {
  id: 'p-bob',
  game_id: 'g1',
  auth_user_id: 'u-bob',
  player_code: '7301',
  display_name: 'Bob',
  joined_at: '2026-12-17T11:51:00.000Z',
};

const charlie: Player = {
  id: 'p-charlie',
  game_id: 'g1',
  auth_user_id: 'u-charlie',
  player_code: '1945',
  display_name: 'Charlie',
  joined_at: '2026-12-17T11:52:00.000Z',
};

const playersMap = new Map<string, Player>([
  [alice.player_code, alice],
  [bob.player_code, bob],
  [charlie.player_code, charlie],
]);

function makeRequest(overrides: Partial<SignatureRequest> = {}): SignatureRequest {
  return {
    id: 'req-1',
    game_id: 'g1',
    question_id: 'q1',
    owner_player_id: alice.id,
    owner_player_code: alice.player_code,
    owner_display_name: alice.display_name,
    signer_player_id: bob.id,
    signer_player_code: bob.player_code,
    signer_display_name: bob.display_name,
    status: 'pending',
    created_at: new Date(NOW - 10_000).toISOString(),
    expires_at: new Date(NOW + 50_000).toISOString(),
    responded_at: null,
    ...overrides,
  };
}

describe('Signature System validation', () => {
  it('allows a valid signature request and approval', () => {
    const reqCheck = validateSignatureRequest({
      gameStatus: 'running',
      ownerPlayer: alice,
      signerCodeRaw: '7301',
      knownPlayersByCode: playersMap,
      questionBelongsToGame: true,
      existingSignatures: [],
      questionId: 'q1',
      outgoingRequests: [],
      nowMs: NOW,
    });
    expect(reqCheck.valid).toBe(true);

    const approveCheck = validateRequestTransition({
      request: makeRequest(),
      actorPlayerId: bob.id,
      action: 'approve',
      gameStatus: 'running',
      existingSignatures: [],
      nowMs: NOW,
    });
    expect(approveCheck.valid).toBe(true);
  });

  it('rejects self-signing on request and approval', () => {
    const selfReq = validateSignatureRequest({
      gameStatus: 'running',
      ownerPlayer: alice,
      signerCodeRaw: alice.player_code,
      knownPlayersByCode: playersMap,
      questionBelongsToGame: true,
      existingSignatures: [],
      questionId: 'q1',
      outgoingRequests: [],
      nowMs: NOW,
    });
    expect(selfReq.valid).toBe(false);
    expect(selfReq.code).toBe('CANNOT_SIGN_OWN_CARD');

    const selfApprove = validateRequestTransition({
      request: makeRequest({
        signer_player_id: alice.id,
        signer_player_code: alice.player_code,
        signer_display_name: alice.display_name,
      }),
      actorPlayerId: alice.id,
      action: 'approve',
      gameStatus: 'running',
      existingSignatures: [],
      nowMs: NOW,
    });
    expect(selfApprove.valid).toBe(false);
    expect(selfApprove.code).toBe('CANNOT_SIGN_OWN_CARD');
  });

  it('allows only one signature per person per board (SIGNER_ALREADY_USED)', () => {
    const bobSignedQ1: Signature = {
      id: 'sig-1',
      game_id: 'g1',
      question_id: 'q1',
      owner_player_id: alice.id,
      signer_player_id: bob.id,
      signer_player_code: bob.player_code,
      signer_display_name: bob.display_name,
      signed_at: new Date(NOW - 5000).toISOString(),
    };

    // Bob cannot sign q2 on Alice's card
    const secondReqToBob = validateSignatureRequest({
      gameStatus: 'running',
      ownerPlayer: alice,
      signerCodeRaw: bob.player_code,
      knownPlayersByCode: playersMap,
      questionBelongsToGame: true,
      existingSignatures: [bobSignedQ1],
      questionId: 'q2',
      outgoingRequests: [],
      nowMs: NOW,
    });
    expect(secondReqToBob.valid).toBe(false);
    expect(secondReqToBob.code).toBe('SIGNER_ALREADY_USED');

    // Bob cannot approve an already-pending request for q2 on Alice's card
    const secondApproveByBob = validateRequestTransition({
      request: makeRequest({ id: 'req-2', question_id: 'q2' }),
      actorPlayerId: bob.id,
      action: 'approve',
      gameStatus: 'running',
      existingSignatures: [bobSignedQ1],
      nowMs: NOW,
    });
    expect(secondApproveByBob.valid).toBe(false);
    expect(secondApproveByBob.code).toBe('SIGNER_ALREADY_USED');

    // Charlie CAN still sign q2 on Alice's card
    const reqToCharlie = validateSignatureRequest({
      gameStatus: 'running',
      ownerPlayer: alice,
      signerCodeRaw: charlie.player_code,
      knownPlayersByCode: playersMap,
      questionBelongsToGame: true,
      existingSignatures: [bobSignedQ1],
      questionId: 'q2',
      outgoingRequests: [],
      nowMs: NOW,
    });
    expect(reqToCharlie.valid).toBe(true);

    // Alice CAN still sign one square on Bob's card (reverse direction)
    const bobAsksAlice = validateSignatureRequest({
      gameStatus: 'running',
      ownerPlayer: bob,
      signerCodeRaw: alice.player_code,
      knownPlayersByCode: playersMap,
      questionBelongsToGame: true,
      existingSignatures: [bobSignedQ1],
      questionId: 'q1',
      outgoingRequests: [],
      nowMs: NOW,
    });
    expect(bobAsksAlice.valid).toBe(true);
  });

  it('rejects invalid Player ID formats and unknown players', () => {
    const badFormat = validateSignatureRequest({
      gameStatus: 'running',
      ownerPlayer: alice,
      signerCodeRaw: 'ABCD',
      questionBelongsToGame: true,
      existingSignatures: [],
      questionId: 'q1',
      outgoingRequests: [],
      nowMs: NOW,
    });
    expect(badFormat.valid).toBe(false);
    expect(badFormat.code).toBe('INVALID_INPUT');

    const unknown = validateSignatureRequest({
      gameStatus: 'running',
      ownerPlayer: alice,
      signerCodeRaw: '9999',
      knownPlayersByCode: playersMap,
      questionBelongsToGame: true,
      existingSignatures: [],
      questionId: 'q1',
      outgoingRequests: [],
      nowMs: NOW,
    });
    expect(unknown.valid).toBe(false);
    expect(unknown.code).toBe('PLAYER_NOT_FOUND');
  });

  it('rejects expired requests', () => {
    const expiredReq = makeRequest({
      expires_at: new Date(NOW - 1000).toISOString(),
    });
    const res = validateRequestTransition({
      request: expiredReq,
      actorPlayerId: bob.id,
      action: 'approve',
      gameStatus: 'running',
      existingSignatures: [],
      nowMs: NOW,
    });
    expect(res.valid).toBe(false);
    expect(res.code).toBe('REQUEST_EXPIRED');
  });

  it('rejects duplicate signature on an already-completed cell', () => {
    const existingSig: Signature = {
      id: 'sig-1',
      game_id: 'g1',
      question_id: 'q1',
      owner_player_id: alice.id,
      signer_player_id: charlie.id,
      signer_player_code: charlie.player_code,
      signer_display_name: charlie.display_name,
      signed_at: new Date(NOW - 5000).toISOString(),
    };

    const reqCheck = validateSignatureRequest({
      gameStatus: 'running',
      ownerPlayer: alice,
      signerCodeRaw: bob.player_code,
      knownPlayersByCode: playersMap,
      questionBelongsToGame: true,
      existingSignatures: [existingSig],
      questionId: 'q1',
      outgoingRequests: [],
      nowMs: NOW,
    });
    expect(reqCheck.valid).toBe(false);
    expect(reqCheck.code).toBe('CELL_ALREADY_SIGNED');

    const approveCheck = validateRequestTransition({
      request: makeRequest(),
      actorPlayerId: bob.id,
      action: 'approve',
      gameStatus: 'running',
      existingSignatures: [existingSig],
      nowMs: NOW,
    });
    expect(approveCheck.valid).toBe(false);
    expect(approveCheck.code).toBe('CELL_ALREADY_SIGNED');
  });

  it('rejects approving a rejected or cancelled request', () => {
    const rejected = makeRequest({ status: 'rejected' });
    const res1 = validateRequestTransition({
      request: rejected,
      actorPlayerId: bob.id,
      action: 'approve',
      gameStatus: 'running',
      existingSignatures: [],
      nowMs: NOW,
    });
    expect(res1.valid).toBe(false);
    expect(res1.code).toBe('REQUEST_ALREADY_PROCESSED');

    const cancelled = makeRequest({ status: 'cancelled' });
    const res2 = validateRequestTransition({
      request: cancelled,
      actorPlayerId: bob.id,
      action: 'approve',
      gameStatus: 'running',
      existingSignatures: [],
      nowMs: NOW,
    });
    expect(res2.valid).toBe(false);
    expect(res2.code).toBe('REQUEST_ALREADY_PROCESSED');
  });

  it('rejects requests and approvals after game ends', () => {
    const reqAfterEnd = validateSignatureRequest({
      gameStatus: 'ended',
      ownerPlayer: alice,
      signerCodeRaw: bob.player_code,
      knownPlayersByCode: playersMap,
      questionBelongsToGame: true,
      existingSignatures: [],
      questionId: 'q1',
      outgoingRequests: [],
      nowMs: NOW,
    });
    expect(reqAfterEnd.valid).toBe(false);
    expect(reqAfterEnd.code).toBe('GAME_ENDED');

    const approveAfterEnd = validateRequestTransition({
      request: makeRequest(),
      actorPlayerId: bob.id,
      action: 'approve',
      gameStatus: 'ended',
      existingSignatures: [],
      nowMs: NOW,
    });
    expect(approveAfterEnd.valid).toBe(false);
    expect(approveAfterEnd.code).toBe('GAME_ENDED');
  });

  it('rejects unauthorized approval or cancellation', () => {
    const unauthApprove = validateRequestTransition({
      request: makeRequest(),
      actorPlayerId: charlie.id,
      action: 'approve',
      gameStatus: 'running',
      existingSignatures: [],
      nowMs: NOW,
    });
    expect(unauthApprove.valid).toBe(false);
    expect(unauthApprove.code).toBe('UNAUTHORIZED');

    const unauthCancel = validateRequestTransition({
      request: makeRequest(),
      actorPlayerId: bob.id,
      action: 'cancel',
      gameStatus: 'running',
      existingSignatures: [],
      nowMs: NOW,
    });
    expect(unauthCancel.valid).toBe(false);
    expect(unauthCancel.code).toBe('UNAUTHORIZED');
  });

  it('enforces active outgoing and per-minute rate limits', () => {
    const activeList = Array.from({ length: MAX_ACTIVE_OUTGOING }, (_, i) =>
      makeRequest({ id: `r-${i}`, question_id: `q-${i}` }),
    );
    const activeLimit = validateSignatureRequest({
      gameStatus: 'running',
      ownerPlayer: alice,
      signerCodeRaw: bob.player_code,
      knownPlayersByCode: playersMap,
      questionBelongsToGame: true,
      existingSignatures: [],
      questionId: 'q-extra',
      outgoingRequests: activeList,
      nowMs: NOW,
    });
    expect(activeLimit.valid).toBe(false);
    expect(activeLimit.code).toBe('RATE_LIMITED');

    const recentCancelled = Array.from({ length: MAX_REQUESTS_PER_MINUTE }, (_, i) =>
      makeRequest({
        id: `c-${i}`,
        question_id: `qc-${i}`,
        status: 'cancelled',
        created_at: new Date(NOW - 10_000).toISOString(),
      }),
    );
    const minuteLimit = validateSignatureRequest({
      gameStatus: 'running',
      ownerPlayer: alice,
      signerCodeRaw: bob.player_code,
      knownPlayersByCode: playersMap,
      questionBelongsToGame: true,
      existingSignatures: [],
      questionId: 'q-extra',
      outgoingRequests: recentCancelled,
      nowMs: NOW,
    });
    expect(minuteLimit.valid).toBe(false);
    expect(minuteLimit.code).toBe('RATE_LIMITED');
  });

  it('allows only one winner when simultaneous approval requests target the same cell', () => {
    const reqFromBob = makeRequest({ id: 'req-bob', signer_player_id: bob.id });
    const reqFromCharlie = makeRequest({
      id: 'req-charlie',
      signer_player_id: charlie.id,
      signer_player_code: charlie.player_code,
      signer_display_name: charlie.display_name,
    });

    const signatures: Signature[] = [];
    const first = validateRequestTransition({
      request: reqFromBob,
      actorPlayerId: bob.id,
      action: 'approve',
      gameStatus: 'running',
      existingSignatures: signatures,
      nowMs: NOW,
    });
    expect(first.valid).toBe(true);

    signatures.push({
      id: 'sig-first',
      game_id: 'g1',
      question_id: 'q1',
      owner_player_id: alice.id,
      signer_player_id: bob.id,
      signer_player_code: bob.player_code,
      signer_display_name: bob.display_name,
      signed_at: new Date(NOW).toISOString(),
    });

    const second = validateRequestTransition({
      request: reqFromCharlie,
      actorPlayerId: charlie.id,
      action: 'approve',
      gameStatus: 'running',
      existingSignatures: signatures,
      nowMs: NOW,
    });
    expect(second.valid).toBe(false);
    expect(second.code).toBe('CELL_ALREADY_SIGNED');
  });

  it('partitions incoming, outgoing, and expired history accurately', () => {
    const incoming = makeRequest({
      id: 'in-1',
      owner_player_id: bob.id,
      owner_player_code: bob.player_code,
      owner_display_name: bob.display_name,
      signer_player_id: alice.id,
      signer_player_code: alice.player_code,
      signer_display_name: alice.display_name,
    });
    const outgoing = makeRequest({ id: 'out-1' });
    const expired = makeRequest({
      id: 'exp-1',
      expires_at: new Date(NOW - 5000).toISOString(),
    });

    const res = partitionRequests([incoming, outgoing, expired], alice.id, NOW);
    expect(res.incomingPending.map((r) => r.id)).toEqual(['in-1']);
    expect(res.outgoingPending.map((r) => r.id)).toEqual(['out-1']);
    expect(res.history.map((r) => r.id)).toEqual(['exp-1']);
    expect(res.history[0]?.status).toBe('expired');
  });
});
