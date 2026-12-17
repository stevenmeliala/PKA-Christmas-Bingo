import { useState } from 'react';
import { Award, CheckSquare, Sparkles } from 'lucide-react';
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
        <div className="flex items-center gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 shadow-sm">
          <div className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
            <CheckSquare className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] font-medium text-[var(--color-text-muted)]">
              Completed Squares
            </p>
            <p className="text-lg font-bold tabular-nums leading-tight">
              {lineResult.completedCellCount} / {TOTAL_CELLS}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 shadow-sm">
          <div className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
            <Award className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] font-medium text-[var(--color-text-muted)]">
              Bingo Lines
            </p>
            <p className="text-lg font-bold tabular-nums leading-tight">
              {lineResult.lineCount} / {WINNING_LINE_COUNT}
            </p>
          </div>
        </div>
      </div>

      {lineResult.isWinner ? (
        <div
          role="status"
          className="flex items-center gap-3 rounded-2xl border border-amber-500/40 bg-[var(--color-accent-soft)] px-4 py-3 text-sm"
        >
          <Sparkles className="h-5 w-5 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
          <div>
            <p className="font-bold">
              {result?.rank
                ? `You finished #${result.rank} on the leaderboard!`
                : 'You completed 4+ Bingo lines!'}
            </p>
            <p className="text-xs text-[var(--color-text-muted)]">
              {result?.rank
                ? 'Your official completion time is locked in. Keep mingling until the host ends the game.'
                : 'The Top 5 spots were already filled, but you can keep playing and helping others sign squares.'}
            </p>
          </div>
        </div>
      ) : null}

      <BingoGrid
        questions={questions}
        signatureByQuestionId={signatureByQuestionId}
        outgoingPending={outgoingPending}
        lineResult={lineResult}
        disabled={game.status !== 'running'}
        onSelectCell={handleSelectCell}
      />

      <p className="text-center text-xs text-[var(--color-text-muted)]">
        Tap any incomplete square to enter a friend&apos;s Player ID and request a signature.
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
