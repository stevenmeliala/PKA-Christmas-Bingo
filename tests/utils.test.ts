import { describe, expect, it } from 'bun:test';
import { isValidPlayerCode, normalizePlayerCode } from '../src/utils/playerCode';
import { escapeCsvCell } from '../src/utils/csv';
import { formatElapsed, formatRemainingSeconds } from '../src/utils/time';

describe('playerCode utilities', () => {
  it('strips non-digits during normalization', () => {
    expect(normalizePlayerCode(' 48-29 ')).toBe('4829');
    expect(normalizePlayerCode('ab12cd34')).toBe('1234');
  });

  it('accepts 4-digit numeric codes and rejects letters or wrong lengths', () => {
    expect(isValidPlayerCode('4829')).toBe(true);
    expect(isValidPlayerCode('0007')).toBe(true);
    expect(isValidPlayerCode('K7P2')).toBe(false);
    expect(isValidPlayerCode('123')).toBe(false);
    expect(isValidPlayerCode('12345')).toBe(false);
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
