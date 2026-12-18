import { Sparkles, Users } from 'lucide-react';
import {
  ChristmasTreeIllustration,
  GiftIllustration,
  HollyAccent,
} from '../../components/ChristmasDecor';
import type { Game, Player } from '../../types/domain';

interface LobbyViewProps {
  game: Game;
  player: Player;
}

export function LobbyView({ game, player }: LobbyViewProps) {
  return (
    <div className="space-y-5">
      <div className="festive-card overflow-hidden text-center">
        <div className="festive-ribbon" aria-hidden="true" />
        <div className="p-6">
          <div className="flex items-end justify-center gap-2">
            <GiftIllustration className="h-11 w-11" />
            <ChristmasTreeIllustration className="h-20 w-20" />
            <GiftIllustration className="h-10 w-10" />
          </div>

          <h2 className="font-display mt-3 text-xl font-bold tracking-tight">{game.title}</h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Welcome, <strong className="text-[var(--color-text)]">{player.display_name}</strong>
          </p>

          <div className="mt-5 rounded-2xl border-2 border-[var(--color-accent-border)] bg-[var(--color-primary-soft)] p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-primary-text)]">
              Your Anonymous Player ID
            </p>
            <p className="mt-1 font-mono text-4xl font-extrabold tracking-[0.25em] text-[var(--color-text)]">
              {player.player_code}
            </p>
          </div>

          <div className="mt-5 flex items-center justify-center gap-2 rounded-2xl bg-[var(--color-surface-muted)] px-4 py-3 text-sm">
            <Users className="h-4 w-4 text-[var(--color-primary-text)]" aria-hidden="true" />
            <span className="font-bold tabular-nums">{game.participant_count}</span>
            <span className="text-[var(--color-text-muted)]">
              {game.participant_count === 1
                ? 'participant registered'
                : 'participants registered'}
            </span>
          </div>

          <p className="mt-4 text-sm text-[var(--color-text-muted)]">
            Your Bingo adventure starts soon! Keep this page open — your 3×3 Bingo board will
            appear automatically as soon as the host starts.
          </p>
        </div>
      </div>

      <section
        aria-labelledby="how-to-play-heading"
        className="festive-card p-5"
      >
        <div className="flex items-center gap-2">
          <HollyAccent className="h-4 w-6 shrink-0" />
          <Sparkles className="h-4 w-4 text-[var(--color-accent-text)]" aria-hidden="true" />
          <h3 id="how-to-play-heading" className="font-display text-sm font-bold">
            How to Play
          </h3>
        </div>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-[var(--color-text-muted)]">
          <li>Mingle with other participants and find someone who shares an answer.</li>
          <li>
            Tap that square on your board and enter their 4-digit{' '}
            <strong className="text-[var(--color-text)]">Player ID</strong>. Each person can only
            sign <strong className="text-[var(--color-text)]">one square</strong> on your card.
          </li>
          <li>
            Once they approve the request on their phone, the square is marked complete. Complete{' '}
            <strong className="text-[var(--color-text)]">3 different lines</strong> to qualify for
            the Top 5 leaderboard!
          </li>
        </ol>
      </section>
    </div>
  );
}
