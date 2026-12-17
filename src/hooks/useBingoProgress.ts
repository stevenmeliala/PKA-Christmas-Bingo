import { useMemo } from 'react';
import {
  detectCompletedLines,
  getCompletedPositionsFromSignatures,
} from '../features/bingo/bingoLogic';
import type { Question, Signature } from '../types/domain';

export function useBingoProgress(
  questions: readonly Question[],
  signatures: readonly Signature[],
) {
  const completedPositions = useMemo(
    () => getCompletedPositionsFromSignatures(questions, signatures),
    [questions, signatures],
  );

  const lineResult = useMemo(
    () => detectCompletedLines(completedPositions),
    [completedPositions],
  );

  const signatureByQuestionId = useMemo(() => {
    const map = new Map<string, Signature>();
    for (const sig of signatures) {
      map.set(sig.question_id, sig);
    }
    return map;
  }, [signatures]);

  return {
    completedPositions,
    lineResult,
    signatureByQuestionId,
  };
}
