import type { BingoLine } from '../../types/domain';

function cellCenter(position: number): { x: number; y: number } {
  const row = Math.floor(position / 4);
  const col = position % 4;
  return {
    x: col * 25 + 12.5,
    y: row * 25 + 12.5,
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
      className="pointer-events-none absolute inset-0 h-full w-full"
    >
      {lines.map((line) => {
        const start = cellCenter(line.positions[0]);
        const end = cellCenter(line.positions[3]);
        return (
          <line
            key={line.id}
            x1={start.x}
            y1={start.y}
            x2={end.x}
            y2={end.y}
            stroke="var(--color-accent)"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeOpacity="0.48"
          />
        );
      })}
    </svg>
  );
}
