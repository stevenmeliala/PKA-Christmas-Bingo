import { useState } from 'react';
import { Check, Copy, ShieldCheck } from 'lucide-react';
import { ThemeToggle } from '../../components/ThemeToggle';
import type { BingoLineResult, GameResult, Player } from '../../types/domain';
import { TOTAL_CELLS } from './bingoLogic';

interface ProfileViewProps {
  player: Player;
  lineResult: BingoLineResult;
  result: GameResult | null;
}

export function ProfileView({ player, lineResult, result }: ProfileViewProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(player.player_code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="space-y-4">
      <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 text-center shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
          Show this ID when signing
        </p>
        <p className="mt-2 font-mono text-5xl font-extrabold tracking-[0.25em]">
          {player.player_code}
        </p>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="mt-4 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-4 py-2 text-xs font-semibold hover:bg-[var(--color-border)]"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
              <span>Copied ID</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Copy Player ID</span>
            </>
          )}
        </button>

        <div className="mt-5 grid grid-cols-3 gap-2 border-t border-[var(--color-border)] pt-4 text-center">
          <div>
            <p className="text-[11px] text-[var(--color-text-muted)]">Name</p>
            <p className="truncate text-sm font-semibold">{player.display_name}</p>
          </div>
          <div>
            <p className="text-[11px] text-[var(--color-text-muted)]">Squares</p>
            <p className="text-sm font-semibold tabular-nums">
              {lineResult.completedCellCount}/{TOTAL_CELLS}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[var(--color-text-muted)]">Lines</p>
            <p className="text-sm font-semibold tabular-nums">
              {lineResult.lineCount}
              {result?.rank ? ` (#${result.rank})` : ''}
            </p>
          </div>
        </div>
      </section>

      <div className="flex items-start gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-xs text-[var(--color-text-muted)]">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong className="text-[var(--color-text)]">Privacy protected:</strong> Your
          display name is only visible to the event organizer. Other participants only see
          your 4-character Player ID (<span className="font-mono font-semibold">{player.player_code}</span>).
        </p>
      </div>

      <ThemeToggle />
    </div>
  );
}
