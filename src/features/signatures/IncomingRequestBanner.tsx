import { BellRing, Check, X } from 'lucide-react';
import type { Question, SignatureRequest } from '../../types/domain';
import { formatRemainingSeconds } from '../../utils/time';

interface IncomingRequestBannerProps {
  incoming: readonly SignatureRequest[];
  questionsById: ReadonlyMap<string, Question>;
  serverNowMs: number;
  busyIds: Record<string, boolean>;
  onApprove: (requestId: string) => void;
  onReject: (requestId: string) => void;
  onViewAll: () => void;
}

export function IncomingRequestBanner({
  incoming,
  questionsById,
  serverNowMs,
  busyIds,
  onApprove,
  onReject,
  onViewAll,
}: IncomingRequestBannerProps) {
  const latest = incoming[0];
  if (!latest) {
    return null;
  }

  const question = questionsById.get(latest.question_id);
  const secondsLeft = formatRemainingSeconds(latest.expires_at, serverNowMs);
  const isBusy = Boolean(busyIds[latest.id]);

  return (
    <section
      aria-label="Incoming signature request"
      className="mx-auto mt-3 w-full max-w-2xl px-4"
    >
      <div className="rounded-2xl border-2 border-[var(--color-accent)] bg-[var(--color-accent-soft)] p-3.5 shadow-md">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[var(--color-accent)]">
            <BellRing className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {incoming.length === 1
                ? 'Signature Request'
                : `${incoming.length} Incoming Requests`}
            </span>
          </div>
          <span className="rounded-full bg-[var(--color-surface)] px-2 py-0.5 font-mono text-xs font-semibold tabular-nums">
            {secondsLeft}s
          </span>
        </div>

        <p className="mt-1.5 text-sm font-semibold text-[var(--color-text)]">
          A participant wants you to confirm a shared answer.
        </p>

        <div className="mt-2 rounded-xl bg-[var(--color-surface)]/90 px-3 py-2 text-xs">
          <span className="text-[var(--color-text-muted)]">From Player </span>
          <span className="font-mono font-bold tracking-wider">
            {latest.owner_player_code}
          </span>
          {question ? (
            <p className="mt-1 font-medium text-[var(--color-text)]">
              &ldquo;{question.question_text}&rdquo;
            </p>
          ) : null}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isBusy || secondsLeft === 0}
            onClick={() => onApprove(latest.id)}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-3 py-2 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-60"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>Approve</span>
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onReject(latest.id)}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-muted)] disabled:opacity-60"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Reject</span>
          </button>
          {incoming.length > 1 ? (
            <button
              type="button"
              onClick={onViewAll}
              className="inline-flex min-h-11 items-center justify-center rounded-xl px-3 py-2 text-xs font-semibold underline"
            >
              View all ({incoming.length})
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
