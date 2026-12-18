import { describe, expect, it } from 'bun:test';
import {
  BINGO_LINES,
  detectCompletedLines,
  getCompletedPositionsFromSignatures,
} from '../src/features/bingo/bingoLogic';
import type { Question, Signature } from '../src/types/domain';

describe('detectCompletedLines (3x3)', () => {
  it('handles an empty board', () => {
    const res = detectCompletedLines([]);
    expect(res.completedCellCount).toBe(0);
    expect(res.lineCount).toBe(0);
    expect(res.completedLines).toEqual([]);
    expect(res.isWinner).toBe(false);
    expect(res.winningPositions.size).toBe(0);
  });

  it('detects each of the three horizontal lines', () => {
    const rows = [
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
    ];
    rows.forEach((positions, idx) => {
      const res = detectCompletedLines(positions);
      expect(res.lineCount).toBe(1);
      expect(res.completedLines[0]?.id).toBe(`row-${idx}`);
      expect(res.isWinner).toBe(false);
    });
  });

  it('detects each of the three vertical lines', () => {
    const cols = [
      [0, 3, 6],
      [1, 4, 7],
      [2, 5, 8],
    ];
    cols.forEach((positions, idx) => {
      const res = detectCompletedLines(positions);
      expect(res.lineCount).toBe(1);
      expect(res.completedLines[0]?.id).toBe(`col-${idx}`);
      expect(res.isWinner).toBe(false);
    });
  });

  it('detects both diagonal lines', () => {
    const d0 = detectCompletedLines([0, 4, 8]);
    expect(d0.lineCount).toBe(1);
    expect(d0.completedLines[0]?.id).toBe('diag-0');

    const d1 = detectCompletedLines([2, 4, 6]);
    expect(d1.lineCount).toBe(1);
    expect(d1.completedLines[0]?.id).toBe('diag-1');
  });

  it('does not mark winner on exactly two completed lines', () => {
    // row-0 (0,1,2) + col-0 (0,3,6) -> 2 lines
    const res = detectCompletedLines([0, 1, 2, 3, 6]);
    expect(res.lineCount).toBe(2);
    expect(res.isWinner).toBe(false);
  });

  it('marks winner at exactly three completed lines without double counting overlapping lines', () => {
    // row-0 (0,1,2), row-1 (3,4,5), col-0 (0,3,6) -> wait: 2,4,6 completes diag-1!
    // Use row-0 (0,1,2), row-2 (6,7,8), col-1 (1,4,7):
    // Positions: [0,1,2,4,6,7,8] -> check diags: 0,4,8 is diag-0!
    // Use row-0 (0,1,2), col-0 (0,3,6), col-2 (2,5,8) -> positions [0,1,2,3,5,6,8]:
    // row-0: 0,1,2 ✓; row-1: 3,4?,5 (no); row-2: 6,7?,8 (no)
    // col-0: 0,3,6 ✓; col-1: 1,4?,7? (no); col-2: 2,5,8 ✓
    // diag-0: 0,4?,8 (no); diag-1: 2,4?,6 (no)
    const res = detectCompletedLines([0, 1, 2, 3, 5, 6, 8]);
    expect(res.lineCount).toBe(3);
    expect(res.isWinner).toBe(true);
    expect(res.completedLines.map((l) => l.id)).toEqual([
      'row-0',
      'col-0',
      'col-2',
    ]);
  });

  it('handles overlapping diagonal and row/column intersections accurately', () => {
    // 0,1,2 (row-0), 0,3,6 (col-0), 0,4,8 (diag-0), 2,4,6 (diag-1) -> 4 unique lines
    const res = detectCompletedLines([0, 1, 2, 3, 4, 6, 8]);
    expect(res.lineCount).toBe(4);
    expect(res.isWinner).toBe(true);
    expect(new Set(res.completedLines.map((l) => l.id)).size).toBe(4);
  });

  it('counts all 8 lines on a full 3x3 board', () => {
    const full = Array.from({ length: 9 }, (_, i) => i);
    const res = detectCompletedLines(full);
    expect(res.completedCellCount).toBe(9);
    expect(res.lineCount).toBe(BINGO_LINES.length);
    expect(res.lineCount).toBe(8);
    expect(res.isWinner).toBe(true);
  });

  it('deduplicates repeated positions and ignores positions >= 9 or invalid', () => {
    const res = detectCompletedLines([0, 0, 1, 2, -1, 9, 15, 1.5]);
    expect(res.completedCellCount).toBe(3);
    expect(res.lineCount).toBe(1);
  });
});

describe('getCompletedPositionsFromSignatures', () => {
  it('maps signatures back to question board positions', () => {
    const questions: Question[] = [
      { id: 'q0', game_id: 'g1', question_text: 'Q0', position: 0 },
      { id: 'q1', game_id: 'g1', question_text: 'Q1', position: 4 },
      { id: 'q2', game_id: 'g1', question_text: 'Q2', position: 8 },
    ];
    const signatures: Signature[] = [
      {
        id: 's1',
        game_id: 'g1',
        question_id: 'q0',
        owner_player_id: 'p1',
        signer_player_id: 'p2',
        signer_player_code: '7301',
        signer_display_name: 'Bob',
        signed_at: '2026-12-17T10:00:00Z',
      },
      {
        id: 's2',
        game_id: 'g1',
        question_id: 'q2',
        owner_player_id: 'p1',
        signer_player_id: 'p3',
        signer_player_code: '1945',
        signer_display_name: 'Charlie',
        signed_at: '2026-12-17T10:01:00Z',
      },
    ];
    const positions = getCompletedPositionsFromSignatures(questions, signatures);
    expect([...positions]).toEqual([0, 8]);
  });
});
