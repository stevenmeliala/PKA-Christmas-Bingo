import { useEffect, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Lock, Plus, Save, Sparkles, Trash2 } from 'lucide-react';
import { TOTAL_CELLS } from '../bingo/bingoLogic';
import { SAMPLE_BINGO_QUESTIONS } from './sampleQuestions';
import type { GameStatus, Question } from '../../types/domain';
import { getErrorMessage } from '../../lib/errors';

interface QuestionEditorViewProps {
  gameStatus: GameStatus;
  savedQuestions: readonly Question[];
  onSaveQuestions: (texts: string[]) => Promise<void>;
  onOpenLobby: () => Promise<void>;
}

export function QuestionEditorView({
  gameStatus,
  savedQuestions,
  onSaveQuestions,
  onOpenLobby,
}: QuestionEditorViewProps) {
  const isLocked = gameStatus === 'running' || gameStatus === 'ended';
  const [items, setItems] = useState<string[]>(() =>
    savedQuestions.length > 0
      ? [...savedQuestions].sort((a, b) => a.position - b.position).map((q) => q.question_text)
      : [''],
  );
  const [saving, setSaving] = useState(false);
  const [openingLobby, setOpeningLobby] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!dirty) {
      setItems(
        savedQuestions.length > 0
          ? [...savedQuestions]
              .sort((a, b) => a.position - b.position)
              .map((q) => q.question_text)
          : [''],
      );
    }
  }, [savedQuestions, dirty]);

  const trimmedValid = items.map((s) => s.trim()).filter((s) => s.length > 0);
  const canOpenLobby =
    gameStatus === 'draft' &&
    !dirty &&
    savedQuestions.length === TOTAL_CELLS;

  const updateItem = (idx: number, val: string) => {
    setDirty(true);
    setItems((prev) => prev.map((item, i) => (i === idx ? val : item)));
  };

  const moveItem = (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= items.length) return;
    setDirty(true);
    setItems((prev) => {
      const next = [...prev];
      const temp = next[idx]!;
      next[idx] = next[target]!;
      next[target] = temp;
      return next;
    });
  };

  const removeItem = (idx: number) => {
    setDirty(true);
    setItems((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      return next.length > 0 ? next : [''];
    });
  };

  const addItem = () => {
    if (items.length >= TOTAL_CELLS) return;
    setDirty(true);
    setItems((prev) => [...prev, '']);
  };

  const loadSample = () => {
    setDirty(true);
    setError(null);
    setItems([...SAMPLE_BINGO_QUESTIONS]);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (isLocked) return;

    const cleaned = items.map((s) => s.trim()).filter((s) => s.length > 0);
    if (cleaned.length !== TOTAL_CELLS) {
      setError(
        `Please enter all ${TOTAL_CELLS} questions before saving (currently ${cleaned.length}/${TOTAL_CELLS} filled).`,
      );
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await onSaveQuestions(cleaned);
      setDirty(false);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleOpenLobby = async () => {
    setError(null);
    setOpeningLobby(true);
    try {
      await onOpenLobby();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setOpeningLobby(false);
    }
  };

  return (
    <section aria-labelledby="questions-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="questions-heading" className="text-lg font-bold">
            Bingo Board Questions ({trimmedValid.length} / {TOTAL_CELLS})
          </h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            Configure all 16 questions in 4×4 order (rows 1–4, left to right).
          </p>
        </div>

        {!isLocked ? (
          <button
            type="button"
            onClick={loadSample}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--color-surface-muted)]"
          >
            <Sparkles className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
            <span>Load 16 Sample Questions</span>
          </button>
        ) : null}
      </div>

      {isLocked ? (
        <div className="flex items-center gap-2.5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-4 py-3 text-sm text-[var(--color-text-muted)]">
          <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Questions are locked because the game has already started.</span>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="rounded-2xl border border-red-500/40 bg-[var(--color-danger-soft)] p-3.5 text-sm"
        >
          {error}
        </div>
      ) : null}

      <form onSubmit={handleSave} className="space-y-2.5" noValidate>
        <ol className="space-y-2">
          {items.map((text, idx) => {
            const row = Math.floor(idx / 4) + 1;
            const col = (idx % 4) + 1;
            const fieldId = `question-input-${idx}`;
            return (
              <li
                key={idx}
                className="flex items-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5"
              >
                <div className="flex w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-[var(--color-surface-muted)] py-1.5 text-center">
                  <span className="text-xs font-bold tabular-nums">#{idx + 1}</span>
                  <span className="text-[10px] text-[var(--color-text-muted)]">
                    R{row}·C{col}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <label htmlFor={fieldId} className="visually-hidden">
                    Question {idx + 1}
                  </label>
                  <input
                    id={fieldId}
                    type="text"
                    value={text}
                    readOnly={isLocked}
                    maxLength={160}
                    placeholder={`Enter question #${idx + 1}...`}
                    onChange={(e) => updateItem(idx, e.target.value)}
                    className="w-full rounded-xl border border-transparent bg-transparent px-2.5 py-2 text-sm focus:border-[var(--color-border)] focus:bg-[var(--color-surface-muted)]"
                  />
                </div>

                {!isLocked ? (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveItem(idx, -1)}
                      aria-label={`Move question ${idx + 1} up`}
                      className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === items.length - 1}
                      onClick={() => moveItem(idx, 1)}
                      aria-label={`Move question ${idx + 1} down`}
                      className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(idx)}
                      aria-label={`Remove question ${idx + 1}`}
                      className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>

        {!isLocked ? (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              disabled={items.length >= TOTAL_CELLS}
              onClick={addItem}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium hover:bg-[var(--color-surface-muted)] disabled:opacity-40"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Question ({items.length}/{TOTAL_CELLS})</span>
            </button>

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-60"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{saving ? 'Saving...' : 'Save 16 Questions'}</span>
              </button>

              {gameStatus === 'draft' ? (
                <button
                  type="button"
                  disabled={!canOpenLobby || openingLobby}
                  onClick={() => void handleOpenLobby()}
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--color-accent)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-45"
                >
                  <span>{openingLobby ? 'Opening...' : 'Open Lobby'}</span>
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </form>
    </section>
  );
}
