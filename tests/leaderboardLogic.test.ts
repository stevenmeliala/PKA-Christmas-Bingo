import { describe, expect, it } from 'bun:test';
import { rankQualifiers, sortLeaderboard } from '../src/features/leaderboard/leaderboardLogic';

describe('Leaderboard and ranking logic (3-line threshold)', () => {
  it('ranks the first player to reach 3 lines as #1', () => {
    const ranked = rankQualifiers([
      {
        player_id: 'p1',
        player_code: '4829',
        display_name: 'Alice',
        completed_at: '2026-12-17T12:03:00.000Z',
        completed_line_count: 3,
      },
    ]);
    expect(ranked).toHaveLength(1);
    expect(ranked[0]?.rank).toBe(1);
    expect(ranked[0]?.player_code).toBe('4829');
    expect(ranked[0]?.display_name).toBeNull();
  });

  it('orders by earliest completion timestamp and handles ties deterministically', () => {
    const ranked = rankQualifiers(
      [
        {
          player_id: 'p-b',
          player_code: 'BBBB',
          display_name: 'Bob',
          completed_at: '2026-12-17T12:05:00.000Z',
          completed_line_count: 4,
        },
        {
          player_id: 'p-a',
          player_code: 'AAAA',
          display_name: 'Alice',
          completed_at: '2026-12-17T12:05:00.000Z',
          completed_line_count: 3,
        },
        {
          player_id: 'p-c',
          player_code: 'CCCC',
          display_name: 'Carol',
          completed_at: '2026-12-17T12:02:00.000Z',
          completed_line_count: 3,
        },
      ],
      true,
    );

    expect(ranked.map((e) => [e.rank, e.player_code, e.display_name])).toEqual([
      [1, 'CCCC', 'Carol'],
      [2, 'AAAA', 'Alice'],
      [3, 'BBBB', 'Bob'],
    ]);
  });

  it('preserves a qualifier initial completion timestamp when extra lines are completed later', () => {
    const ranked = rankQualifiers([
      {
        player_id: 'p1',
        player_code: 'K7P2',
        completed_at: '2026-12-17T12:01:00.000Z',
        completed_line_count: 3,
      },
      {
        player_id: 'p1',
        player_code: 'K7P2',
        completed_at: '2026-12-17T12:04:00.000Z',
        completed_line_count: 5,
      },
      {
        player_id: 'p2',
        player_code: 'M4X8',
        completed_at: '2026-12-17T12:02:00.000Z',
        completed_line_count: 3,
      },
    ]);

    expect(ranked[0]?.player_code).toBe('K7P2');
    expect(ranked[0]?.completed_at).toBe('2026-12-17T12:01:00.000Z');
    expect(ranked[0]?.completed_line_count).toBe(5);
  });

  it('returns fewer than five winners when fewer than five qualify (2 lines does not qualify)', () => {
    expect(rankQualifiers([])).toEqual([]);
    const two = rankQualifiers([
      {
        player_id: 'p1',
        player_code: 'K7P2',
        completed_at: '2026-12-17T12:01:00.000Z',
        completed_line_count: 3,
      },
      {
        player_id: 'p2',
        player_code: 'M4X8',
        completed_at: '2026-12-17T12:02:00.000Z',
        completed_line_count: 3,
      },
      {
        player_id: 'p3',
        player_code: 'R9T3',
        completed_at: '2026-12-17T12:03:00.000Z',
        completed_line_count: 2,
      },
    ]);
    expect(two).toHaveLength(2);
  });

  it('caps winners at the first five qualifying players', () => {
    const seven = Array.from({ length: 7 }, (_, i) => ({
      player_id: `p${i + 1}`,
      player_code: `C00${i + 1}`,
      completed_at: new Date(Date.parse('2026-12-17T12:00:00.000Z') + i * 1000).toISOString(),
      completed_line_count: 3,
    }));

    const topFive = rankQualifiers(seven);
    expect(topFive).toHaveLength(5);
    expect(topFive.map((e) => e.rank)).toEqual([1, 2, 3, 4, 5]);
    expect(topFive.map((e) => e.player_id)).toEqual(['p1', 'p2', 'p3', 'p4', 'p5']);
  });

  it('sorts leaderboard entries cleanly', () => {
    const sorted = sortLeaderboard([
      {
        rank: 2,
        player_id: 'p2',
        player_code: 'M4X8',
        display_name: null,
        completed_at: '2026-12-17T12:05:00.000Z',
        completed_line_count: 3,
      },
      {
        rank: 1,
        player_id: 'p1',
        player_code: 'K7P2',
        display_name: null,
        completed_at: '2026-12-17T12:01:00.000Z',
        completed_line_count: 3,
      },
    ]);
    expect(sorted[0]?.rank).toBe(1);
    expect(sorted[1]?.rank).toBe(2);
  });
});
