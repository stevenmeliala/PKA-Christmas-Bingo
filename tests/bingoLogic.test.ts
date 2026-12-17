import { describe, expect, it } from 'bun:test';
import {
  BINGO_LINES,
  detectCompletedLines,
  getCompletedPositionsFromSignatures,
} from '../src/features/bingo/bingoLogic';
import type { Question, Signature } from '../src/types/domain';

describe('detectCompletedLines', () => {
  it('handles an empty board', () => {
    const res = detectCompletedLines([]);
    expect(res.completedCellCount).toBe(0);
    expect(res.lineCount).toBe(0);
    expect(res.completedLines).toEqual([]);
    expect(res.isWinner).toBe(false);
    expect(res.winningPositions.size).toBe(0);
  });

  it('detects each of the four horizontal lines', () => {
    const rows = [
      [0, 1, 2, 3],
      [4, 5, 6, 7],
      [8, 9, 10, 11],
      [12, 13, 14, 15],
    ];
    rows.forEach((positions, idx) => {
      const res = detectCompletedLines(positions);
      expect(res.lineCount).toBe(1);
      expect(res.completedLines[0]?.id).toBe(`row-${idx}`);
      expect(res.isWinner).toBe(false);
    });
  });

  it('detects each of the four vertical lines', () => {
    const cols = [
      [0, 4, 8, 12],
      [1, 5, 9, 13],
      [2, 6, 10, 14],
      [3, 7, 11, 15],
    ];
    cols.forEach((positions, idx) => {
      const res = detectCompletedLines(positions);
      expect(res.lineCount).toBe(1);
      expect(res.completedLines[0]?.id).toBe(`col-${idx}`);
      expect(res.isWinner).toBe(false);
    });
  });

  it('detects both diagonal lines', () => {
    const d0 = detectCompletedLines([0, 5, 10, 15]);
    expect(d0.lineCount).toBe(1);
    expect(d0.completedLines[0]?.id).toBe('diag-0');

    const d1 = detectCompletedLines([3, 6, 9, 12]);
    expect(d1.lineCount).toBe(1);
    expect(d1.completedLines[0]?.id).toBe('diag-1');
  });

  it('does not mark winner on exactly three completed lines', () => {
    // row-0 (0,1,2,3), col-0 (0,4,8,12), diag-0 (0,5,10,15) = 3 lines
    const res = detectCompletedLines([0, 1, 2, 3, 4, 8, 12, 5, 10, 15]);
    expect(res.lineCount).toBe(3);
    expect(res.isWinner).toBe(false);
  });

  it('marks winner at exactly four completed lines without double counting overlapping lines', () => {
    // row-0 (0,1,2,3), row-1 (4,5,6,7), col-0 (0,4,8,12), col-3 (3,7,11,15)
    const res = detectCompletedLines([0, 1, 2, 3, 4, 5, 6, 7, 8, 11, 12, 15]);
    expect(res.lineCount).toBe(4);
    expect(res.isWinner).toBe(true);
    expect(res.completedLines.map((l) => l.id)).toEqual([
      'row-0',
      'row-1',
      'col-0',
      'col-3',
    ]);
  });

  it('handles overlapping diagonal and row/column intersections accurately', () => {
    // 0,1,2,3 (row-0), 4,8,12 (col-0), 5,10,15 (diag-0), 6,9 (diag-1) -> 4 lines: row-0, col-0, diag-0, diag-1
    const res = detectCompletedLines([0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 15]);
    expect(res.lineCount).toBe(4);
    expect(res.isWinner).toBe(true);
    expect(new Set(res.completedLines.map((l) => l.id)).size).toBe(4);
  });

  it('counts more than four lines up to all 10 on a full board', () => {
    const full = Array.from({ length: 16 }, (_, i) => i);
    const res = detectCompletedLines(full);
    expect(res.completedCellCount).toBe(16);
    expect(res.lineCount).toBe(BINGO_LINES.length);
    expect(res.lineCount).toBe(10);
    expect(res.isWinner).toBe(true);
  });

  it('deduplicates repeated positions and ignores out-of-range positions', () => {
    const res = detectCompletedLines([0, 0, 1, 2, 3, -1, 16, 99, 1.5]);
    expect(res.completedCellCount).toBe(4);
    expect(res.lineCount).toBe(1);
  });
});

describe('getCompletedPositionsFromSignatures', () => {
  it('maps signatures back to question board positions', () => {
    const questions: Question[] = [
      { id: 'q0', game_id: 'g1', question_text: 'Q0', position: 0 },
      { id: 'q1', game_id: 'g1', question_text: 'Q1', position: 5 },
      { id: 'q2', game_id: 'g1', question_text: 'Q2', position: 10 },
      { id: 'q3', game_id: 'g1', question_text: 'Q3', position: 15 },
    ];
    const signatures: Signature[] = [
      {
        id: 's1',
        game_id: 'g1',
        question_id: 'q0',
        owner_player_id: 'p1',
        signer_player_id: 'p2',
        signer_player_code: 'M4X8',
        signed_at: '2026-12-17T10:00:00Z',
      },
      {
        id: 's2',
        game_id: 'g1',
        question_id: 'q3',
        owner_player_id: 'p1',
        signer_player_id: 'p3',
        signer_player_code: 'R9T3',
        signed_at: '2026-12-17T10:01:00Z',
      },
    ];
    const positions = getCompletedPositionsFromSignatures(questions, signatures);
    expect([...positions]).toEqual([0, 15]);
  });
});
