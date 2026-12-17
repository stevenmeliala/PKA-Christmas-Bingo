import { Check, Clock } from 'lucide-react';
import type { BingoLineResult, Question, Signature, SignatureRequest } from '../../types/domain';
import { cn } from '../../utils/cn';
import { BingoLineOverlay } from './BingoLineOverlay';

interface BingoGridProps {
  questions: readonly Question[];
  signatureByQuestionId: ReadonlyMap<string, Signature>;
  outgoingPending: readonly SignatureRequest[];
  lineResult: BingoLineResult;
  disabled?: boolean;
  onSelectCell: (question: Question) => void;
}

export function BingoGrid({
  questions,
  signatureByQuestionId,
  outgoingPending,
  lineResult,
  disabled = false,
  onSelectCell,
}: BingoGridProps) {
  const pendingByQuestionId = new Map<string, number>();
  for (const req of outgoingPending) {
    pendingByQuestionId.set(
      req.question_id,
      (pendingByQuestionId.get(req.question_id) ?? 0) + 1,
    );
  }

  const orderedQuestions = [...questions].sort((a, b) => a.position - b.position);

  return (
    <div className="relative mx-auto w-full max-w-lg">
      <div
        role="group"
        aria-label="4 by 4 Bingo board"
        className="grid grid-cols-4 gap-1.5 sm:gap-2.5"
      >
        {orderedQuestions.map((q) => {
          const signature = signatureByQuestionId.get(q.id);
          const isCompleted = Boolean(signature);
          const pendingCount = pendingByQuestionId.get(q.id) ?? 0;
          const isInCompletedLine = lineResult.winningPositions.has(q.position);

          return (
            <button
              key={q.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectCell(q)}
              aria-label={`Square ${q.position + 1}: ${q.question_text}. ${
                isCompleted
                  ? `Completed, signed by ${signature!.signer_player_code}`
                  : pendingCount > 0
                    ? `${pendingCount} pending request`
                    : 'Not completed'
              }`}
              className={cn(
                'relative flex aspect-square min-h-[76px] flex-col justify-between overflow-hidden rounded-xl border p-1.5 text-left transition-all sm:min-h-[104px] sm:rounded-2xl sm:p-2.5',
                'active:scale-[0.98] disabled:cursor-default disabled:active:scale-100',
                isCompleted
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-text)] shadow-sm'
                  : pendingCount > 0
                    ? 'border-dashed border-[var(--color-accent)] bg-[var(--color-accent-soft)]/70 text-[var(--color-text)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:border-[var(--color-primary)]/60',
                isInCompletedLine && 'ring-2 ring-[var(--color-accent)] ring-offset-1 ring-offset-[var(--color-bg)]',
              )}
            >
              <span className="line-clamp-4 text-[11px] font-medium leading-tight sm:text-xs">
                {q.question_text}
              </span>

              <div className="mt-1 flex items-center justify-between gap-1">
                {isCompleted ? (
                  <>
                    <span className="inline-flex items-center gap-0.5 rounded-md bg-[var(--color-primary)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                      {signature!.signer_player_code}
                    </span>
                    <Check
                      className="h-3.5 w-3.5 shrink-0 text-[var(--color-primary)]"
                      aria-hidden="true"
                    />
                  </>
                ) : pendingCount > 0 ? (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[var(--color-accent)]">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    <span>Pending</span>
                  </span>
                ) : (
                  <span className="text-[10px] font-medium text-[var(--color-text-muted)]">
                    #{q.position + 1}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <BingoLineOverlay lines={lineResult.completedLines} />
    </div>
  );
}
