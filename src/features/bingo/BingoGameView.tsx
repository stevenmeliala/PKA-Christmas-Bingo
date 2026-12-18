import { useEffect, useRef, useState } from 'react';
import { Award, CheckSquare, Sparkles } from 'lucide-react';
import { HollyAccent, SnowflakeMark } from '../../components/ChristmasDecor';
import type {
  BingoLineResult,
  Game,
  GameResult,
  Player,
  Question,
  Signature,
  SignatureRequest,
} from '../../types/domain';
import { CellDetailDialog } from '../signatures/CellDetailDialog';
import { SignatureRequestDialog } from '../signatures/SignatureRequestDialog';
import { TOTAL_CELLS, WINNING_LINE_COUNT } from './bingoLogic';
import { BingoGrid } from './BingoGrid';

interface BingoGameViewProps {
  game: Game;
  player: Player;
  questions: readonly Question[];
  signatures: readonly Signature[];
  signatureByQuestionId: ReadonlyMap<string, Signature>;
  outgoingPending: readonly SignatureRequest[];
  lineResult: BingoLineResult;
  result: GameResult | null;
  serverNowMs: number;
  sending: boolean;
  busyIds: Record<string, boolean>;
  onSendRequest: (questionId: string, signerCode: string) => Promise<unknown>;
  onCancelRequest: (requestId: string) => Promise<unknown>;
}

export function BingoGameView({
  game,
  player,
  questions,
  signatures,
  signatureByQuestionId,
  outgoingPending,
  lineResult,
  result,
  serverNowMs,
  sending,
  busyIds,
  onSendRequest,
  onCancelRequest,
}: BingoGameViewProps) {
  const [selectedForRequest, setSelectedForRequest] = useState<Question | null>(null);
  const [selectedCompleted, setSelectedCompleted] = useState<Question | null>(null);
  const [lineAnnouncement, setLineAnnouncement] = useState<string | null>(null);
  const prevLineCountRef = useRef<number | null>(null);

  useEffect(() => {
    const count = lineResult.lineCount;
    if (prevLineCountRef.current !== null && count > prevLineCountRef.current && count < WINNING_LINE_COUNT) {
      setLineAnnouncement(
        count === 1
          ? "Bingo! You've completed a line!"
          : `Bingo! You've completed ${count} lines!`,
      );
      const timer = window.setTimeout(() => setLineAnnouncement(null), 4500);
      prevLineCountRef.current = count;
      return () => window.clearTimeout(timer);
    }
    prevLineCountRef.current = count;
    return undefined;
  }, [lineResult.lineCount]);

  const handleSelectCell = (question: Question) => {
    if (signatureByQuestionId.has(question.id)) {
      setSelectedCompleted(question);
    } else {
      setSelectedForRequest(question);
    }
  };

  const completedSignature = selectedCompleted
    ? (signatureByQuestionId.get(selectedCompleted.id) ?? null)
    : null;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5">
        <div className="festive-card flex items-center gap-3 px-3.5 py-2.5">
          <div className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]">
            <CheckSquare className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-[var(--color-text-muted)]">
              Completed Squares
            </p>
            <p className="text-lg font-extrabold tabular-nums leading-tight">
              {lineResult.completedCellCount} / {TOTAL_CELLS}
            </p>
          </div>
        </div>

        <div className="festive-card flex items-center gap-3 px-3.5 py-2.5">
          <div className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]">
            <Award className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-[var(--color-text-muted)]">
              Bingo Lines
            </p>
            <p className="text-lg font-extrabold tabular-nums leading-tight">
              {lineResult.lineCount} / {WINNING_LINE_COUNT}
            </p>
          </div>
        </div>
      </div>

      {lineResult.isWinner ? (
        <div
          role="status"
          className="animate-festive-enter flex items-center gap-3 rounded-2xl border-2 border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] px-4 py-3 text-sm shadow-sm"
        >
          <Sparkles
            className="h-5 w-5 shrink-0 text-[var(--color-accent-text)]"
            aria-hidden="true"
          />
          <div>
            <p className="font-bold text-[var(--color-text)]">
              {result?.rank
                ? `Three lines! You placed #${result.rank} on the leaderboard!`
                : "Three lines! You're a Christmas champion!"}
            </p>
            <p className="text-xs text-[var(--color-text-muted)]">
              {result?.rank
                ? 'Your official completion time is locked in. Keep mingling until the host ends the game.'
                : 'The Top 5 spots were already filled, but you can keep playing and helping others sign squares.'}
            </p>
          </div>
        </div>
      ) : lineAnnouncement ? (
        <div
          role="status"
          className="animate-festive-enter flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] px-4 py-2.5 text-sm font-bold text-[var(--color-accent-text)] shadow-sm"
        >
          <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{lineAnnouncement}</span>
        </div>
      ) : null}

      <div className="festive-card border-2 border-[var(--color-accent-border)]/70 p-2.5 sm:p-4">
        <div className="mb-2.5 flex items-center justify-between px-1">
          <HollyAccent className="h-4 w-6 shrink-0" />
          <span className="font-display text-xs font-bold uppercase tracking-[0.2em] text-[var(--color-primary-text)]">
            Christmas Bingo
          </span>
          <SnowflakeMark className="h-4 w-4 text-[var(--color-accent-text)]" />
        </div>

        <BingoGrid
          questions={questions}
          signatureByQuestionId={signatureByQuestionId}
          outgoingPending={outgoingPending}
          lineResult={lineResult}
          selectedQuestionId={selectedForRequest?.id ?? selectedCompleted?.id ?? null}
          disabled={game.status !== 'running'}
          onSelectCell={handleSelectCell}
        />
      </div>

      <p className="text-center text-xs text-[var(--color-text-muted)]">
        Tap any incomplete square to enter a friend&apos;s 4-digit ID and request a Christmas
        signature.
      </p>

      <SignatureRequestDialog
        question={selectedForRequest}
        onClose={() => setSelectedForRequest(null)}
        gameStatus={game.status}
        ownerPlayer={player}
        existingSignatures={signatures}
        outgoingRequests={outgoingPending}
        serverNowMs={serverNowMs}
        sending={sending}
        busyIds={busyIds}
        onSendRequest={onSendRequest}
        onCancelRequest={onCancelRequest}
      />

      <CellDetailDialog
        question={selectedCompleted}
        signature={completedSignature}
        onClose={() => setSelectedCompleted(null)}
      />
    </div>
  );
}
