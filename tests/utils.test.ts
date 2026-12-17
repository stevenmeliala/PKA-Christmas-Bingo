import { describe, expect, it } from 'bun:test';
import { isValidPlayerCode, normalizePlayerCode } from '../src/utils/playerCode';
import { escapeCsvCell } from '../src/utils/csv';
import { formatElapsed, formatRemainingSeconds } from '../src/utils/time';

describe('playerCode utilities', () => {
  it('normalizes lowercase and strips punctuation', () => {
    expect(normalizePlayerCode(' k7-p2 ')).toBe('K7P2');
  });

  it('accepts unambiguous 4-char codes and rejects 0/O/1/I/L', () => {
    expect(isValidPlayerCode('K7P2')).toBe(true);
    expect(isValidPlayerCode('M4X8')).toBe(true);
    expect(isValidPlayerCode('0OIL')).toBe(false);
    expect(isValidPlayerCode('K7P')).toBe(false);
    expect(isValidPlayerCode('K7P29')).toBe(false);
  });
});

describe('csv utilities', () => {
  it('quotes fields and neutralizes formula injection prefixes', () => {
    expect(escapeCsvCell('Alice, "Admin"')).toBe('"Alice, ""Admin"""');
    expect(escapeCsvCell('=CMD()')).toBe('"\'=CMD()"');
    expect(escapeCsvCell('+1234')).toBe('"\'+1234"');
    expect(escapeCsvCell('-1234')).toBe('"\'-1234"');
    expect(escapeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(escapeCsvCell(null)).toBe('""');
  });
});

describe('time utilities', () => {
  it('formats elapsed time from started_at', () => {
    expect(
      formatElapsed('2026-12-17T12:00:00.000Z', '2026-12-17T12:04:32.000Z'),
    ).toBe('04:32');
    expect(
      formatElapsed('2026-12-17T12:00:00.000Z', '2026-12-17T13:02:05.000Z'),
    ).toBe('1:02:05');
  });

  it('computes non-negative remaining seconds', () => {
    const now = Date.parse('2026-12-17T12:00:00.000Z');
    expect(formatRemainingSeconds('2026-12-17T12:00:45.000Z', now)).toBe(45);
    expect(formatRemainingSeconds('2026-12-17T11:59:50.000Z', now)).toBe(0);
  });
});
