import type { SupabaseClient } from '@supabase/supabase-js';
import { unwrapRpc } from '../../lib/errors';
import { requireSupabase } from '../../lib/supabase';
import type { RpcResult, Signature, SignatureRequest } from '../../types/domain';

export interface ApproveSignatureResponse {
  signature: Signature;
  completed_line_count: number;
  rank: number | null;
  is_winner: boolean;
}

export async function createSignatureRequest(
  gameId: string,
  questionId: string,
  signerCode: string,
  client: SupabaseClient = requireSupabase(),
): Promise<SignatureRequest> {
  const { data, error } = await client.rpc('create_signature_request', {
    p_game_id: gameId,
    p_question_id: questionId,
    p_signer_code: signerCode,
  });

  return unwrapRpc<SignatureRequest>(data as RpcResult<SignatureRequest> | null, error);
}

export async function approveSignatureRequest(
  requestId: string,
  client: SupabaseClient = requireSupabase(),
): Promise<ApproveSignatureResponse> {
  const { data, error } = await client.rpc('approve_signature_request', {
    p_request_id: requestId,
  });

  return unwrapRpc<ApproveSignatureResponse>(
    data as RpcResult<ApproveSignatureResponse> | null,
    error,
  );
}

export async function rejectSignatureRequest(
  requestId: string,
  client: SupabaseClient = requireSupabase(),
): Promise<SignatureRequest> {
  const { data, error } = await client.rpc('reject_signature_request', {
    p_request_id: requestId,
  });

  return unwrapRpc<SignatureRequest>(data as RpcResult<SignatureRequest> | null, error);
}

export async function cancelSignatureRequest(
  requestId: string,
  client: SupabaseClient = requireSupabase(),
): Promise<SignatureRequest> {
  const { data, error } = await client.rpc('cancel_signature_request', {
    p_request_id: requestId,
  });

  return unwrapRpc<SignatureRequest>(data as RpcResult<SignatureRequest> | null, error);
}
