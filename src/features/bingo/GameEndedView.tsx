import { useState } from 'react';
import { Award, ChevronDown, ChevronUp, PartyPopper, Trophy } from 'lucide-react';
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
      <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center shadow-sm">
        <div
          className={
            isTopFive
              ? 'mx-auto mb-3 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
              : 'mx-auto mb-3 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
          }
        >
          {isTopFive ? (
            <PartyPopper className="h-7 w-7" aria-hidden="true" />
          ) : (
            <Trophy className="h-7 w-7" aria-hidden="true" />
          )}
        </div>

        {isTopFive ? (
          <>
            <h2 className="text-2xl font-extrabold tracking-tight">
              Congratulations! You placed #{result!.rank}!
            </h2>
            <p className="mt-1.5 text-sm text-[var(--color-text-muted)]">
              You completed {lineResult.lineCount} Bingo lines and earned a Top 5 spot.
            </p>
          </>
        ) : lineResult.isWinner ? (
          <>
            <h2 className="text-2xl font-extrabold tracking-tight">
              Great job completing {lineResult.lineCount} lines!
            </h2>
            <p className="mt-1.5 text-sm text-[var(--color-text-muted)]">
              The Top 5 winner spots filled up before you reached 4 lines, but what a run!
            </p>
          </>
        ) : (
          <>
            <h2 className="text-2xl font-extrabold tracking-tight">Game Complete!</h2>
            <p className="mt-1.5 text-sm text-[var(--color-text-muted)]">
              Thanks for playing <strong>{game.title}</strong>. You finished with{' '}
              <span className="font-semibold text-[var(--color-text)]">
                {lineResult.completedCellCount}/{TOTAL_CELLS} squares
              </span>{' '}
              and{' '}
              <span className="font-semibold text-[var(--color-text)]">
                {lineResult.lineCount} {lineResult.lineCount === 1 ? 'line' : 'lines'}
              </span>
              .
            </p>
          </>
        )}
      </section>

      <section aria-labelledby="final-lb-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 id="final-lb-heading" className="flex items-center gap-2 text-base font-bold">
            <Award className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
            <span>Final Top 5 Leaderboard</span>
          </h3>
        </div>

        {leaderboard.length === 0 ? (
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center text-sm text-[var(--color-text-muted)]">
            Nobody completed four Bingo lines before the game ended.
          </div>
        ) : (
          <>
            <LeaderboardTable
              entries={leaderboard}
              startedAt={game.started_at}
              currentPlayerId={player.id}
              totalQualifiers={totalQualifiers}
            />
            {leaderboard.length < 5 ? (
              <p className="text-center text-xs text-[var(--color-text-muted)]">
                {leaderboard.length} {leaderboard.length === 1 ? 'participant' : 'participants'}{' '}
                completed four or more lines.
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
            className="flex min-h-12 w-full items-center justify-between rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-sm font-semibold hover:bg-[var(--color-surface-muted)]"
          >
            <span>View Your Final Bingo Board</span>
            {showBoard ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          {showBoard ? (
            <BingoGrid
              questions={questions}
              signatureByQuestionId={signatureByQuestionId}
              outgoingPending={[]}
              lineResult={lineResult}
              disabled
              onSelectCell={() => {}}
            />
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
