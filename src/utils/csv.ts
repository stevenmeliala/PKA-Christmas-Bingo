import type { Game, LeaderboardEntry, RosterPlayer } from '../types/domain';

const FORMULA_PREFIXES = ['=', '+', '-', '@', '\t', '\r'];

export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return '""';
  }
  let text = String(value);
  if (text.length > 0 && FORMULA_PREFIXES.includes(text[0]!)) {
    text = `'${text}`;
  }
  const escaped = text.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildResultsCsv(
  game: Game,
  leaderboard: LeaderboardEntry[],
  roster: RosterPlayer[],
): string {
  const lines: string[] = [];

  lines.push(['Game Title', 'Status', 'Started At', 'Ended At'].map(escapeCsvCell).join(','));
  lines.push(
    [game.title, game.status, game.started_at ?? '', game.ended_at ?? '']
      .map(escapeCsvCell)
      .join(','),
  );
  lines.push('');

  lines.push(
    ['Top 5 Leaderboard Rank', 'Player ID', 'Display Name', 'Completed Lines', 'Completed At']
      .map(escapeCsvCell)
      .join(','),
  );
  for (const entry of leaderboard) {
    lines.push(
      [
        entry.rank ?? '',
        entry.player_code,
        entry.display_name ?? '',
        entry.completed_line_count,
        entry.completed_at,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }
  lines.push('');

  lines.push(
    [
      'Player ID',
      'Display Name',
      'Completed Cells',
      'Completed Lines',
      'Rank',
      'Completed At',
      'Joined At',
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  for (const player of roster) {
    lines.push(
      [
        player.player_code,
        player.display_name,
        player.completed_cells,
        player.completed_lines,
        player.rank ?? '',
        player.completed_at ?? '',
        player.joined_at,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return lines.join('\r\n');
}

export function downloadCsv(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
