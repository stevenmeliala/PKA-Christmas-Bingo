import { useCallback, useEffect, useMemo, useState } from 'react';
import { partitionRequests } from '../features/signatures/signatureLogic';
import {
  approveSignatureRequest,
  cancelSignatureRequest,
  createSignatureRequest,
  rejectSignatureRequest,
  type ApproveSignatureResponse,
} from '../features/signatures/signatureService';
import type { SignatureRequest } from '../types/domain';
import { useCountdown } from './useCountdown';

interface UseSignatureRequestsOptions {
  gameId: string | undefined;
  playerId: string | undefined;
  requests: SignatureRequest[];
  serverOffsetMs: number;
  onRequestsChange: (updater: (prev: SignatureRequest[]) => SignatureRequest[]) => void;
  onApprovedSignature: (res: ApproveSignatureResponse) => void;
}

export function useSignatureRequests({
  gameId,
  playerId,
  requests,
  serverOffsetMs,
  onRequestsChange,
  onApprovedSignature,
}: UseSignatureRequestsOptions) {
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});
  const [sending, setSending] = useState(false);

  const hasPending = useMemo(
    () => requests.some((r) => r.status === 'pending'),
    [requests],
  );
  const localNowMs = useCountdown(hasPending, 1000);
  const serverNowMs = localNowMs + serverOffsetMs;

  const partitioned = useMemo(() => {
    if (!playerId) {
      return { incomingPending: [], outgoingPending: [], history: [] };
    }
    return partitionRequests(requests, playerId, serverNowMs);
  }, [requests, playerId, serverNowMs]);

  // Schedule local expiry timers aligned to server clock offset
  useEffect(() => {
    const timers: number[] = [];
    for (const req of requests) {
      if (req.status !== 'pending') continue;
      const expMs = Date.parse(req.expires_at);
      if (Number.isNaN(expMs)) continue;
      const delay = expMs - (Date.now() + serverOffsetMs);

      if (delay <= 0) {
        onRequestsChange((prev) =>
          prev.map((item) =>
            item.id === req.id && item.status === 'pending'
              ? { ...item, status: 'expired', responded_at: new Date().toISOString() }
              : item,
          ),
        );
      } else {
        const timerId = window.setTimeout(() => {
          onRequestsChange((prev) =>
            prev.map((item) =>
              item.id === req.id && item.status === 'pending'
                ? { ...item, status: 'expired', responded_at: new Date().toISOString() }
                : item,
            ),
          );
        }, delay + 150);
        timers.push(timerId);
      }
    }

    return () => {
      for (const t of timers) {
        window.clearTimeout(t);
      }
    };
  }, [requests, serverOffsetMs, onRequestsChange]);

  const setItemBusy = (id: string, busy: boolean) => {
    setBusyIds((prev) => {
      if (busy) return { ...prev, [id]: true };
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const sendRequest = useCallback(
    async (questionId: string, signerCode: string): Promise<SignatureRequest> => {
      if (!gameId) {
        throw new Error('Missing game ID.');
      }
      setSending(true);
      try {
        const created = await createSignatureRequest(gameId, questionId, signerCode);
        onRequestsChange((prev) => {
          const exists = prev.some((r) => r.id === created.id);
          return exists ? prev.map((r) => (r.id === created.id ? created : r)) : [created, ...prev];
        });
        return created;
      } finally {
        setSending(false);
      }
    },
    [gameId, onRequestsChange],
  );

  const approve = useCallback(
    async (requestId: string) => {
      setItemBusy(requestId, true);
      try {
        const result = await approveSignatureRequest(requestId);
        onRequestsChange((prev) =>
          prev.map((r) =>
            r.id === requestId
              ? { ...r, status: 'approved', responded_at: new Date().toISOString() }
              : r,
          ),
        );
        onApprovedSignature(result);
      } finally {
        setItemBusy(requestId, false);
      }
    },
    [onRequestsChange, onApprovedSignature],
  );

  const reject = useCallback(
    async (requestId: string) => {
      setItemBusy(requestId, true);
      try {
        const updated = await rejectSignatureRequest(requestId);
        onRequestsChange((prev) =>
          prev.map((r) => (r.id === requestId ? updated : r)),
        );
      } finally {
        setItemBusy(requestId, false);
      }
    },
    [onRequestsChange],
  );

  const cancel = useCallback(
    async (requestId: string) => {
      setItemBusy(requestId, true);
      try {
        const updated = await cancelSignatureRequest(requestId);
        onRequestsChange((prev) =>
          prev.map((r) => (r.id === requestId ? updated : r)),
        );
      } finally {
        setItemBusy(requestId, false);
      }
    },
    [onRequestsChange],
  );

  return {
    ...partitioned,
    serverNowMs,
    busyIds,
    sending,
    sendRequest,
    approve,
    reject,
    cancel,
  };
}
