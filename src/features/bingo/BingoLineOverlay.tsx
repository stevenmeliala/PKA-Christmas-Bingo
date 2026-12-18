import type { BingoLine } from '../../types/domain';

function cellCenter(position: number): { x: number; y: number } {
  const row = Math.floor(position / 3);
  const col = position % 3;
  return {
    x: col * (100 / 3) + 100 / 6,
    y: row * (100 / 3) + 100 / 6,
  };
}

export function BingoLineOverlay({ lines }: { lines: readonly BingoLine[] }) {
  if (lines.length === 0) {
    return null;
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="festive-decorative pointer-events-none absolute inset-0 h-full w-full"
    >
      {lines.map((line) => {
        const start = cellCenter(line.positions[0]);
        const end = cellCenter(line.positions[2]);
        return (
          <g key={line.id} className="animate-line-reveal origin-center">
            <line
              x1={start.x}
              y1={start.y}
              x2={end.x}
              y2={end.y}
              stroke="var(--color-gold)"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeOpacity="0.24"
            />
            <line
              x1={start.x}
              y1={start.y}
              x2={end.x}
              y2={end.y}
              stroke="var(--color-gold)"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeOpacity="0.68"
            />
          </g>
        );
      })}
    </svg>
  );
}
