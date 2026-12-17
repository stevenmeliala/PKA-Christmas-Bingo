import { useEffect, useId, useState, type FormEvent } from 'react';
import { Clock, Send, XCircle } from 'lucide-react';
import { ModalDialog } from '../../components/ModalDialog';
import { getErrorMessage } from '../../lib/errors';
import type { GameStatus, Player, Question, Signature, SignatureRequest } from '../../types/domain';
import { normalizePlayerCode } from '../../utils/playerCode';
import { formatRemainingSeconds } from '../../utils/time';
import { validateSignatureRequest } from './signatureLogic';

interface SignatureRequestDialogProps {
  question: Question | null;
  onClose: () => void;
  gameStatus: GameStatus;
  ownerPlayer: Player;
  existingSignatures: readonly Signature[];
  outgoingRequests: readonly SignatureRequest[];
  serverNowMs: number;
  sending: boolean;
  busyIds: Record<string, boolean>;
  onSendRequest: (questionId: string, signerCode: string) => Promise<unknown>;
  onCancelRequest: (requestId: string) => Promise<unknown>;
}

export function SignatureRequestDialog({
  question,
  onClose,
  gameStatus,
  ownerPlayer,
  existingSignatures,
  outgoingRequests,
  serverNowMs,
  sending,
  busyIds,
  onSendRequest,
  onCancelRequest,
}: SignatureRequestDialogProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();
  const helpId = useId();
  const errId = useId();

  useEffect(() => {
    setCode('');
    setError(null);
  }, [question?.id]);

  const cellPending = question
    ? outgoingRequests.filter(
        (r) => r.question_id === question.id && r.status === 'pending',
      )
    : [];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!question) return;

    const normalized = normalizePlayerCode(code);
    const check = validateSignatureRequest({
      gameStatus,
      ownerPlayer,
      signerCodeRaw: normalized,
      questionBelongsToGame: true,
      existingSignatures,
      questionId: question.id,
      outgoingRequests,
      nowMs: serverNowMs,
    });

    if (!check.valid) {
      setError(check.message ?? 'Invalid Player ID.');
      return;
    }

    setError(null);
    try {
      await onSendRequest(question.id, normalized);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <ModalDialog
      open={Boolean(question)}
      onClose={onClose}
      title="Request Signature"
      description={question ? `Square #${question.position + 1}` : undefined}
    >
      {question ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-3.5 text-sm font-medium">
            {question.question_text}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3" noValidate>
            <div>
              <label
                htmlFor={inputId}
                className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
              >
                Other player&apos;s 4-character ID
              </label>
              <p id={helpId} className="mb-2 text-xs text-[var(--color-text-muted)]">
                Ask the person who shares this answer for their Player ID (shown at the top of
                their screen).
              </p>
              <input
                id={inputId}
                name="signerCode"
                type="text"
                value={code}
                autoFocus
                required
                maxLength={4}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck={false}
                enterKeyHint="send"
                aria-invalid={error ? 'true' : undefined}
                aria-describedby={error ? `${helpId} ${errId}` : helpId}
                placeholder="e.g. M4X8"
                onChange={(e) => {
                  setCode(normalizePlayerCode(e.target.value).slice(0, 4));
                  if (error) setError(null);
                }}
                className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.35em] uppercase text-[var(--color-text)]"
              />
              {error ? (
                <p id={errId} role="alert" className="mt-2 text-xs font-medium text-[var(--color-danger)]">
                  {error}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[var(--color-border)] px-4 py-2.5 text-sm font-medium hover:bg-[var(--color-surface-muted)]"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={sending}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-60"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>{sending ? 'Sending...' : 'Send Request'}</span>
              </button>
            </div>
          </form>

          {cellPending.length > 0 ? (
            <div className="border-t border-[var(--color-border)] pt-3">
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                Pending on this square
              </h2>
              <ul className="space-y-2">
                {cellPending.map((req) => {
                  const secs = formatRemainingSeconds(req.expires_at, serverNowMs);
                  const isBusy = Boolean(busyIds[req.id]);
                  return (
                    <li
                      key={req.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-3 py-2 text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
                        <span className="font-mono font-bold">{req.signer_player_code}</span>
                        <span className="text-xs text-[var(--color-text-muted)] tabular-nums">
                          {secs}s left
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void onCancelRequest(req.id)}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cancel</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </ModalDialog>
  );
}
