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
          <div className="rounded-2xl border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] p-4 text-sm font-semibold">
            {question.question_text}
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-4">
            <div className="flex items-center gap-2.5">
              <CheckCircle2
                className="h-5 w-5 text-[var(--color-primary-text)]"
                aria-hidden="true"
              />
              <div>
                <p className="text-xs text-[var(--color-text-muted)]">Signed by</p>
                <p className="text-lg font-bold">
                  {signature.signer_display_name || signature.signer_player_code}
                </p>
                {signature.signer_display_name ? (
                  <p className="font-mono text-xs text-[var(--color-text-muted)]">
                    ID: {signature.signer_player_code}
                  </p>
                ) : null}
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
            className="btn-secondary inline-flex min-h-12 w-full items-center justify-center px-4 py-2.5 text-sm"
          >
            Done
          </button>
        </div>
      ) : null}
    </ModalDialog>
  );
}
