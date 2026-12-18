import type { BingoLine, BingoLineResult, Question, Signature } from '../../types/domain';

export const BOARD_SIZE = 3;
export const TOTAL_CELLS = 9;
export const WINNING_LINE_COUNT = 3;

export const BINGO_LINES: readonly BingoLine[] = [
  { id: 'row-0', kind: 'row', label: 'Row 1', positions: [0, 1, 2] },
  { id: 'row-1', kind: 'row', label: 'Row 2', positions: [3, 4, 5] },
  { id: 'row-2', kind: 'row', label: 'Row 3', positions: [6, 7, 8] },
  { id: 'col-0', kind: 'col', label: 'Column 1', positions: [0, 3, 6] },
  { id: 'col-1', kind: 'col', label: 'Column 2', positions: [1, 4, 7] },
  { id: 'col-2', kind: 'col', label: 'Column 3', positions: [2, 5, 8] },
  { id: 'diag-0', kind: 'diag', label: 'Diagonal ↘', positions: [0, 4, 8] },
  { id: 'diag-1', kind: 'diag', label: 'Diagonal ↙', positions: [2, 4, 6] },
] as const;

export function detectCompletedLines(completedPositions: Iterable<number>): BingoLineResult {
  const validPositions = new Set<number>();
  for (const pos of completedPositions) {
    if (Number.isInteger(pos) && pos >= 0 && pos < TOTAL_CELLS) {
      validPositions.add(pos);
    }
  }

  const completedLines: BingoLine[] = [];
  const winningPositions = new Set<number>();

  for (const line of BINGO_LINES) {
    const isComplete = line.positions.every((pos) => validPositions.has(pos));
    if (isComplete) {
      completedLines.push(line);
      for (const pos of line.positions) {
        winningPositions.add(pos);
      }
    }
  }

  return {
    completedLines,
    lineCount: completedLines.length,
    completedCellCount: validPositions.size,
    isWinner: completedLines.length >= WINNING_LINE_COUNT,
    winningPositions,
  };
}

export function getCompletedPositionsFromSignatures(
  questions: readonly Question[],
  signatures: readonly Signature[],
): Set<number> {
  const positionByQuestionId = new Map<string, number>();
  for (const q of questions) {
    positionByQuestionId.set(q.id, q.position);
  }

  const positions = new Set<number>();
  for (const sig of signatures) {
    const pos = positionByQuestionId.get(sig.question_id);
    if (pos !== undefined) {
      positions.add(pos);
    }
  }
  return positions;
}
