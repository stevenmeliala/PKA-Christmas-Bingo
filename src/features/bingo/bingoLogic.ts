import type { BingoLine, BingoLineResult, Question, Signature } from '../../types/domain';

export const BOARD_SIZE = 4;
export const TOTAL_CELLS = 16;
export const WINNING_LINE_COUNT = 4;

export const BINGO_LINES: readonly BingoLine[] = [
  { id: 'row-0', kind: 'row', label: 'Row 1', positions: [0, 1, 2, 3] },
  { id: 'row-1', kind: 'row', label: 'Row 2', positions: [4, 5, 6, 7] },
  { id: 'row-2', kind: 'row', label: 'Row 3', positions: [8, 9, 10, 11] },
  { id: 'row-3', kind: 'row', label: 'Row 4', positions: [12, 13, 14, 15] },
  { id: 'col-0', kind: 'col', label: 'Column 1', positions: [0, 4, 8, 12] },
  { id: 'col-1', kind: 'col', label: 'Column 2', positions: [1, 5, 9, 13] },
  { id: 'col-2', kind: 'col', label: 'Column 3', positions: [2, 6, 10, 14] },
  { id: 'col-3', kind: 'col', label: 'Column 4', positions: [3, 7, 11, 15] },
  { id: 'diag-0', kind: 'diag', label: 'Diagonal ↘', positions: [0, 5, 10, 15] },
  { id: 'diag-1', kind: 'diag', label: 'Diagonal ↙', positions: [3, 6, 9, 12] },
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
