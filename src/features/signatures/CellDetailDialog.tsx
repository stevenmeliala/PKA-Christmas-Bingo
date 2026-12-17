import { CheckCircle2 } from 'lucide-react';
import { ModalDialog } from '../../components/ModalDialog';
import type { Question, Signature } from '../../types/domain';
import { formatClockTime } from '../../utils/time';

interface CellDetailDialogProps {
  question: Question | null;
  signature: Signature | null;
  onClose: () => void;
}

export function CellDetailDialog({
  question,
  signature,
  onClose,
}: CellDetailDialogProps) {
  return (
    <ModalDialog
      open={Boolean(question && signature)}
      onClose={onClose}
      title="Completed Square"
      description={question ? `Square #${question.position + 1}` : undefined}
    >
      {question && signature ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-500/30 bg-[var(--color-primary-soft)] p-4 text-sm font-medium">
            {question.question_text}
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-4">
            <div className="flex items-center gap-2.5">
              <CheckCircle2
                className="h-5 w-5 text-[var(--color-primary)]"
                aria-hidden="true"
              />
              <div>
                <p className="text-xs text-[var(--color-text-muted)]">Signed by Player</p>
                <p className="font-mono text-lg font-bold tracking-wider">
                  {signature.signer_player_code}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-[var(--color-text-muted)]">Signed at</p>
              <p className="font-mono text-xs tabular-nums">
                {formatClockTime(signature.signed_at)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[var(--color-surface-muted)] px-4 py-2.5 text-sm font-semibold hover:bg-[var(--color-border)]"
          >
            Done
          </button>
        </div>
      ) : null}
    </ModalDialog>
  );
}
