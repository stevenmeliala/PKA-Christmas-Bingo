import { Check, Clock, Inbox, Send, X } from 'lucide-react';
import { EmptyState } from '../../components/EmptyState';
import { RequestStatusBadge } from '../../components/StatusBadge';
import type { Question, SignatureRequest } from '../../types/domain';
import { formatClockTime, formatRemainingSeconds } from '../../utils/time';
import { SIGNATURE_TTL_SECONDS } from './signatureLogic';

interface RequestsViewProps {
  playerId: string;
  incomingPending: readonly SignatureRequest[];
  outgoingPending: readonly SignatureRequest[];
  history: readonly SignatureRequest[];
  questionsById: ReadonlyMap<string, Question>;
  serverNowMs: number;
  busyIds: Record<string, boolean>;
  onApprove: (requestId: string) => void;
  onReject: (requestId: string) => void;
  onCancel: (requestId: string) => void;
}

export function RequestsView({
  playerId,
  incomingPending,
  outgoingPending,
  history,
  questionsById,
  serverNowMs,
  busyIds,
  onApprove,
  onReject,
  onCancel,
}: RequestsViewProps) {
  return (
    <div className="space-y-6">
      <section aria-labelledby="incoming-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="incoming-heading" className="text-base font-bold">
            Incoming Requests ({incomingPending.length})
          </h2>
        </div>

        {incomingPending.length === 0 ? (
          <EmptyState
            icon={<Inbox className="h-5 w-5" aria-hidden="true" />}
            title="No incoming signature requests"
            description="When another player enters your Player ID, their request will appear here immediately."
          />
        ) : (
          <ul className="space-y-3">
            {incomingPending.map((req) => {
              const question = questionsById.get(req.question_id);
              const secs = formatRemainingSeconds(req.expires_at, serverNowMs);
              const pct = Math.min(100, Math.round((secs / SIGNATURE_TTL_SECONDS) * 100));
              const isBusy = Boolean(busyIds[req.id]);
              return (
                <li
                  key={req.id}
                  className="rounded-2xl border-2 border-[var(--color-accent)] bg-[var(--color-surface)] p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--color-accent)]">
                      From Player{' '}
                      <span className="font-mono text-sm font-bold tracking-wider">
                        {req.owner_player_code}
                      </span>
                    </span>
                    <span className="font-mono text-xs font-semibold tabular-nums text-[var(--color-text-muted)]">
                      {secs}s left
                    </span>
                  </div>

                  <p className="mt-1.5 text-sm font-medium text-[var(--color-text-muted)]">
                    A participant wants you to confirm a shared answer.
                  </p>

                  {question ? (
                    <p className="mt-2 rounded-xl bg-[var(--color-surface-muted)] p-3 text-sm font-semibold">
                      {question.question_text}
                    </p>
                  ) : null}

                  <div
                    className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-muted)]"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full bg-[var(--color-accent)] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={isBusy || secs === 0}
                      onClick={() => onApprove(req.id)}
                      className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-60"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onReject(req.id)}
                      className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-4 py-2.5 text-sm font-semibold hover:bg-[var(--color-border)] disabled:opacity-60"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                      <span>Reject</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="outgoing-heading" className="space-y-3">
        <h2 id="outgoing-heading" className="text-base font-bold">
          Your Outgoing Pending ({outgoingPending.length})
        </h2>

        {outgoingPending.length === 0 ? (
          <EmptyState
            icon={<Send className="h-5 w-5" aria-hidden="true" />}
            title="No outgoing pending requests"
            description="Tap any incomplete square on your Bingo board to request a signature."
          />
        ) : (
          <ul className="space-y-2.5">
            {outgoingPending.map((req) => {
              const question = questionsById.get(req.question_id);
              const secs = formatRemainingSeconds(req.expires_at, serverNowMs);
              const isBusy = Boolean(busyIds[req.id]);
              return (
                <li
                  key={req.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-[var(--color-text-muted)]">Sent to</span>
                      <span className="font-mono font-bold tracking-wider">
                        {req.signer_player_code}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-[var(--color-accent)] tabular-nums">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {secs}s
                      </span>
                    </div>
                    {question ? (
                      <p className="mt-1 truncate text-sm font-medium">
                        {question.question_text}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onCancel(req.id)}
                    className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] px-3 py-2 text-xs font-semibold text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] disabled:opacity-60"
                  >
                    Cancel
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {history.length > 0 ? (
        <section aria-labelledby="history-heading" className="space-y-3">
          <h2 id="history-heading" className="text-base font-bold">
            Recent Activity
          </h2>
          <ul className="space-y-2">
            {history.slice(0, 15).map((req) => {
              const question = questionsById.get(req.question_id);
              const isOutgoing = req.owner_player_id === playerId;
              const peerCode = isOutgoing ? req.signer_player_code : req.owner_player_code;
              return (
                <li
                  key={req.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[var(--color-text-muted)]">
                        {isOutgoing ? 'To' : 'From'}
                      </span>
                      <span className="font-mono font-bold">{peerCode}</span>
                      <span className="text-[var(--color-text-muted)] tabular-nums">
                        {formatClockTime(req.responded_at ?? req.created_at)}
                      </span>
                    </div>
                    {question ? (
                      <p className="mt-0.5 truncate text-[var(--color-text-muted)]">
                        {question.question_text}
                      </p>
                    ) : null}
                  </div>
                  <RequestStatusBadge status={req.status} />
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
