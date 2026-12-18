import { useEffect, useRef, useState } from 'react';
import { Check, Clock } from 'lucide-react';
import type { BingoLineResult, Question, Signature, SignatureRequest } from '../../types/domain';
import { cn } from '../../utils/cn';
import { BingoLineOverlay } from './BingoLineOverlay';

interface BingoGridProps {
  questions: readonly Question[];
  signatureByQuestionId: ReadonlyMap<string, Signature>;
  outgoingPending: readonly SignatureRequest[];
  lineResult: BingoLineResult;
  selectedQuestionId?: string | null;
  disabled?: boolean;
  onSelectCell: (question: Question) => void;
}

export function BingoGrid({
  questions,
  signatureByQuestionId,
  outgoingPending,
  lineResult,
  selectedQuestionId = null,
  disabled = false,
  onSelectCell,
}: BingoGridProps) {
  const [recentCompletedIds, setRecentCompletedIds] = useState<Set<string>>(() => new Set());
  const prevCompletedRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    const current = new Set(signatureByQuestionId.keys());
    if (prevCompletedRef.current === null) {
      prevCompletedRef.current = current;
      return;
    }

    const newlyCompleted: string[] = [];
    for (const id of current) {
      if (!prevCompletedRef.current.has(id)) {
        newlyCompleted.push(id);
      }
    }
    prevCompletedRef.current = current;

    if (newlyCompleted.length > 0) {
      setRecentCompletedIds((prev) => {
        const next = new Set(prev);
        for (const id of newlyCompleted) next.add(id);
        return next;
      });
      const timer = window.setTimeout(() => {
        setRecentCompletedIds((prev) => {
          const next = new Set(prev);
          for (const id of newlyCompleted) next.delete(id);
          return next;
        });
      }, 450);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [signatureByQuestionId]);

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
        aria-label="3 by 3 Bingo board"
        className="grid grid-cols-3 gap-2 sm:gap-3"
      >
        {orderedQuestions.map((q) => {
          const signature = signatureByQuestionId.get(q.id);
          const isCompleted = Boolean(signature);
          const pendingCount = pendingByQuestionId.get(q.id) ?? 0;
          const isInCompletedLine = lineResult.winningPositions.has(q.position);
          const isSelected = selectedQuestionId === q.id;
          const isJustCompleted = recentCompletedIds.has(q.id);
          const signerLabel = signature
            ? signature.signer_display_name || signature.signer_player_code
            : '';

          return (
            <button
              key={q.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectCell(q)}
              aria-label={`Square ${q.position + 1}: ${q.question_text}. ${
                isCompleted
                  ? `Completed, signed by ${signerLabel}`
                  : pendingCount > 0
                    ? `${pendingCount} pending request`
                    : 'Not completed'
              }`}
              className={cn(
                'relative flex aspect-square min-h-[96px] flex-col justify-between overflow-hidden rounded-xl border p-2 text-left transition-colors sm:min-h-[124px] sm:rounded-2xl sm:p-3',
                'active:scale-[0.98] disabled:cursor-default disabled:active:scale-100',
                isCompleted
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-text)] shadow-sm'
                  : pendingCount > 0
                    ? 'border-dashed border-[var(--color-gold)] bg-[var(--color-accent-soft)]/70 text-[var(--color-text)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:border-[var(--color-gold)]',
                isInCompletedLine &&
                  'ring-2 ring-[var(--color-gold)] ring-offset-1 ring-offset-[var(--color-surface)]',
                isSelected &&
                  !isInCompletedLine &&
                  'border-[var(--color-gold)] ring-2 ring-[var(--color-gold)]/70',
                isJustCompleted && 'animate-cell-pop',
              )}
            >
              <span className="line-clamp-4 text-xs font-semibold leading-snug sm:text-sm">
                {q.question_text}
              </span>

              <div className="mt-1 flex items-center justify-between gap-1">
                {isCompleted ? (
                  <>
                    <span
                      className={cn(
                        'max-w-full truncate rounded-md px-1.5 py-0.5 text-[10px] font-bold text-[#FFFAF0]',
                        isInCompletedLine
                          ? 'bg-[var(--color-crimson)]'
                          : 'bg-[var(--color-primary)]',
                      )}
                    >
                      {signerLabel}
                    </span>
                    <Check
                      className="h-3.5 w-3.5 shrink-0 text-[var(--color-primary-text)]"
                      aria-hidden="true"
                    />
                  </>
                ) : pendingCount > 0 ? (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[var(--color-accent-text)]">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    <span>Pending</span>
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold text-[var(--color-text-muted)]">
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
