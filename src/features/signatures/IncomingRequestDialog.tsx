import { useEffect, useState } from 'react';
import { Check, Clock, X } from 'lucide-react';
import { ModalDialog } from '../../components/ModalDialog';
import { getErrorMessage } from '../../lib/errors';
import type { Question, SignatureRequest } from '../../types/domain';
import { formatRemainingSeconds } from '../../utils/time';

interface IncomingRequestDialogProps {
  incoming: readonly SignatureRequest[];
  questionsById: ReadonlyMap<string, Question>;
  serverNowMs: number;
  busyIds: Record<string, boolean>;
  onApprove: (requestId: string) => Promise<void>;
  onReject: (requestId: string) => Promise<void>;
}

export function IncomingRequestDialog({
  incoming,
  questionsById,
  serverNowMs,
  busyIds,
  onApprove,
  onReject,
}: IncomingRequestDialogProps) {
  const latest = incoming[0] ?? null;
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
  }, [latest?.id]);

  const question = latest ? questionsById.get(latest.question_id) : undefined;
  const secondsLeft = latest
    ? formatRemainingSeconds(latest.expires_at, serverNowMs)
    : 0;
  const isBusy = latest ? Boolean(busyIds[latest.id]) : false;
  const senderName = latest
    ? latest.owner_display_name || latest.owner_player_code
    : '';

  const handleAccept = async () => {
    if (!latest) return;
    setError(null);
    try {
      await onApprove(latest.id);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDecline = async () => {
    if (!latest) return;
    setError(null);
    try {
      await onReject(latest.id);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <ModalDialog
      open={Boolean(latest)}
      onClose={() => {}}
      closedBy="none"
      title="Christmas Signature Request"
      description={
        incoming.length > 1 ? `1 of ${incoming.length} pending requests` : undefined
      }
    >
      {latest ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-[var(--color-text)]">
              <strong className="font-bold">{senderName}</strong> wants your Christmas signature!
              Confirm you share this answer.
            </p>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums text-[var(--color-accent-text)]">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {secondsLeft}s
            </span>
          </div>

          {question ? (
            <div className="rounded-2xl border border-[var(--color-border)] border-l-4 border-l-[var(--color-primary)] bg-[var(--color-surface-muted)] p-3.5 text-sm font-semibold">
              {question.question_text}
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="text-xs font-semibold text-[var(--color-danger)]">
              {error}
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleDecline()}
              className="btn-destructive inline-flex min-h-12 items-center justify-center gap-1.5 px-4 py-2.5 text-sm"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Decline</span>
            </button>
            <button
              type="button"
              disabled={isBusy || secondsLeft === 0}
              onClick={() => void handleAccept()}
              className="btn-primary inline-flex min-h-12 items-center justify-center gap-1.5 px-4 py-2.5 text-sm"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Accept</span>
            </button>
          </div>
        </div>
      ) : null}
    </ModalDialog>
  );
}
