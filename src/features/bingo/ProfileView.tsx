import { ShieldCheck } from 'lucide-react';
import { HollyAccent } from '../../components/ChristmasDecor';
import { ThemeToggle } from '../../components/ThemeToggle';
import type { BingoLineResult, GameResult, Player } from '../../types/domain';
import { TOTAL_CELLS } from './bingoLogic';

interface ProfileViewProps {
  player: Player;
  lineResult: BingoLineResult;
  result: GameResult | null;
}

export function ProfileView({ player, lineResult, result }: ProfileViewProps) {
  return (
    <div className="space-y-4">
      <section className="festive-card overflow-hidden border-2 border-[var(--color-accent-border)]/70 text-center">
        <div className="festive-ribbon" aria-hidden="true" />
        <div className="p-5">
          <div className="flex items-center justify-center gap-1.5">
            <HollyAccent className="h-3.5 w-5" />
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-primary-text)]">
              Show this ID when signing
            </p>
          </div>
          <p className="mt-2 font-mono text-5xl font-extrabold tracking-[0.25em]">
            {player.player_code}
          </p>

          <div className="mt-5 grid grid-cols-3 gap-2 border-t border-[var(--color-border)] pt-4 text-center">
            <div>
              <p className="text-[11px] text-[var(--color-text-muted)]">Name</p>
              <p className="truncate text-sm font-bold">{player.display_name}</p>
            </div>
            <div>
              <p className="text-[11px] text-[var(--color-text-muted)]">Squares</p>
              <p className="text-sm font-bold tabular-nums">
                {lineResult.completedCellCount}/{TOTAL_CELLS}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[var(--color-text-muted)]">Lines</p>
              <p className="text-sm font-bold tabular-nums">
                {lineResult.lineCount}
                {result?.rank ? ` (#${result.rank})` : ''}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="festive-card flex items-start gap-3 p-4 text-xs text-[var(--color-text-muted)]">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary-text)]" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong className="text-[var(--color-text)]">Privacy protected:</strong> The full
          participant list and public leaderboard never expose names — only the host and
          players you directly exchange signature requests with see your name alongside your
          Player ID (<span className="font-mono font-semibold">{player.player_code}</span>).
        </p>
      </div>

      <ThemeToggle />
    </div>
  );
}
