import { useState } from 'react';
import { Check, Copy, Sparkles, Users } from 'lucide-react';
import type { Game, Player } from '../../types/domain';

interface LobbyViewProps {
  game: Game;
  player: Player;
}

export function LobbyView({ game, player }: LobbyViewProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(player.player_code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure on restricted contexts
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center shadow-sm">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-[var(--color-accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--color-accent)]">
          <span className="h-2 w-2 rounded-full bg-[var(--color-accent)] motion-safe:animate-pulse" />
          <span>Waiting in Lobby</span>
        </div>

        <h2 className="mt-4 text-xl font-bold tracking-tight">{game.title}</h2>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">
          Welcome, <strong className="text-[var(--color-text)]">{player.display_name}</strong>
        </p>

        <div className="mt-5 rounded-2xl border border-emerald-500/30 bg-[var(--color-primary-soft)] p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary)]">
            Your Anonymous Player ID
          </p>
          <p className="mt-1 font-mono text-4xl font-extrabold tracking-[0.25em] text-[var(--color-text)]">
            {player.player_code}
          </p>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="mt-3 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-1.5 text-xs font-semibold hover:bg-[var(--color-surface-muted)]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[var(--color-primary)]" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy Player ID</span>
              </>
            )}
          </button>
        </div>

        <div className="mt-5 flex items-center justify-center gap-2 rounded-2xl bg-[var(--color-surface-muted)] px-4 py-3 text-sm">
          <Users className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
          <span className="font-semibold tabular-nums">{game.participant_count}</span>
          <span className="text-[var(--color-text-muted)]">
            {game.participant_count === 1
              ? 'participant registered'
              : 'participants registered'}
          </span>
        </div>

        <p className="mt-4 text-sm text-[var(--color-text-muted)]">
          The administrator has not started the game yet. Keep this page open — your
          4×4 Bingo board will appear automatically as soon as the host starts.
        </p>
      </div>

      <section
        aria-labelledby="how-to-play-heading"
        className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-sm"
      >
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
          <h3 id="how-to-play-heading" className="text-sm font-bold">
            How to Play
          </h3>
        </div>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-[var(--color-text-muted)]">
          <li>Mingle with other participants and find someone who shares an answer.</li>
          <li>
            Tap that square on your board and enter their 4-character{' '}
            <strong className="text-[var(--color-text)]">Player ID</strong>.
          </li>
          <li>
            Once they approve the request on their phone, the square is marked complete.
            Complete <strong className="text-[var(--color-text)]">4 different lines</strong>{' '}
            to qualify for the Top 5 leaderboard!
          </li>
        </ol>
      </section>
    </div>
  );
}
