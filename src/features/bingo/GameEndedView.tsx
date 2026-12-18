import { useState } from 'react';
import { ChevronDown, ChevronUp, PartyPopper, Trophy } from 'lucide-react';
import { GiftIllustration, HollyAccent } from '../../components/ChristmasDecor';
import type {
  BingoLineResult,
  Game,
  GameResult,
  LeaderboardEntry,
  Player,
  Question,
  Signature,
} from '../../types/domain';
import { LeaderboardTable } from '../leaderboard/LeaderboardTable';
import { BingoGrid } from './BingoGrid';
import { TOTAL_CELLS } from './bingoLogic';

interface GameEndedViewProps {
  game: Game;
  player: Player;
  questions: readonly Question[];
  signatureByQuestionId: ReadonlyMap<string, Signature>;
  lineResult: BingoLineResult;
  result: GameResult | null;
  leaderboard: LeaderboardEntry[];
  totalQualifiers: number;
}

export function GameEndedView({
  game,
  player,
  questions,
  signatureByQuestionId,
  lineResult,
  result,
  leaderboard,
  totalQualifiers,
}: GameEndedViewProps) {
  const [showBoard, setShowBoard] = useState(false);

  const isTopFive = Boolean(result?.rank && result.rank >= 1 && result.rank <= 5);

  return (
    <div className="space-y-6">
      <section className="festive-card overflow-hidden text-center">
        <div className="festive-ribbon" aria-hidden="true" />
        <div className="p-6">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-danger)]">
            The final results are in!
          </p>

          <div className="mt-3 flex items-center justify-center gap-2">
            {isTopFive ? (
              <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]">
                <PartyPopper className="h-7 w-7" aria-hidden="true" />
              </div>
            ) : (
              <GiftIllustration className="h-14 w-14" />
            )}
          </div>

          {isTopFive ? (
            <>
              <h2 className="font-display mt-3 text-2xl font-extrabold tracking-tight">
                Congratulations! You placed #{result!.rank}!
              </h2>
              <p className="mt-1.5 text-sm text-[var(--color-text-muted)]">
                Three lines! You&apos;re a Christmas champion with a Top 5 finish.
              </p>
            </>
          ) : lineResult.isWinner ? (
            <>
              <h2 className="font-display mt-3 text-2xl font-extrabold tracking-tight">
                Three lines! You&apos;re a Christmas champion!
              </h2>
              <p className="mt-1.5 text-sm text-[var(--color-text-muted)]">
                The Top 5 winner spots filled up before you reached 3 lines, but what a festive run!
              </p>
            </>
          ) : (
            <>
              <h2 className="font-display mt-3 text-2xl font-extrabold tracking-tight">
                Thank You for Playing!
              </h2>
              <p className="mt-1.5 text-sm text-[var(--color-text-muted)]">
                Thanks for celebrating in <strong>{game.title}</strong>. You finished with{' '}
                <span className="font-bold text-[var(--color-text)]">
                  {lineResult.completedCellCount}/{TOTAL_CELLS} squares
                </span>{' '}
                and{' '}
                <span className="font-bold text-[var(--color-text)]">
                  {lineResult.lineCount} {lineResult.lineCount === 1 ? 'line' : 'lines'}
                </span>
                .
              </p>
            </>
          )}
        </div>
      </section>

      <section aria-labelledby="final-lb-heading" className="space-y-3">
        <div className="flex items-center gap-2">
          <HollyAccent className="h-4 w-6 shrink-0" />
          <Trophy className="h-4 w-4 text-[var(--color-accent-text)]" aria-hidden="true" />
          <h3 id="final-lb-heading" className="font-display text-lg font-bold">
            Christmas Bingo Champions!
          </h3>
        </div>

        {leaderboard.length === 0 ? (
          <div className="festive-card p-6 text-center text-sm text-[var(--color-text-muted)]">
            Nobody completed three Bingo lines before the game ended.
          </div>
        ) : (
          <>
            <LeaderboardTable
              entries={leaderboard}
              startedAt={game.started_at}
              currentPlayerId={player.id}
              totalQualifiers={totalQualifiers}
              celebrationIntensity={isTopFive ? 'celebration' : 'normal'}
            />
            {leaderboard.length < 5 ? (
              <p className="text-center text-xs text-[var(--color-text-muted)]">
                {leaderboard.length} {leaderboard.length === 1 ? 'participant' : 'participants'}{' '}
                completed three or more lines.
              </p>
            ) : null}
          </>
        )}
      </section>

      {questions.length > 0 ? (
        <section className="space-y-3">
          <button
            type="button"
            aria-expanded={showBoard}
            onClick={() => setShowBoard((v) => !v)}
            className="btn-secondary flex min-h-12 w-full items-center justify-between px-4 py-3 text-sm"
          >
            <span>View Your Final Bingo Board</span>
            {showBoard ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          {showBoard ? (
            <div className="festive-card p-3 sm:p-4">
              <BingoGrid
                questions={questions}
                signatureByQuestionId={signatureByQuestionId}
                outgoingPending={[]}
                lineResult={lineResult}
                disabled
                onSelectCell={() => {}}
              />
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
