import { useId, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import {
  ChristmasTreeIllustration,
  FestiveBackdrop,
  OrnamentMark,
  SnowScallopBorder,
  Snowfall,
} from '../components/ChristmasDecor';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const UUID_REGEX =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

export function HomePage() {
  useDocumentTitle('PKA Christmas Bingo');
  const navigate = useNavigate();
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();
  const errId = useId();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const match = input.trim().match(UUID_REGEX);
    if (!match) {
      setError('Paste a valid game link or Game ID (UUID).');
      return;
    }
    setError(null);
    navigate(`/join/${match[0]}`);
  };

  return (
    <div className="relative flex min-h-dvh flex-col">
      <FestiveBackdrop />
      <Snowfall />

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8"
      >
        <div className="festive-card overflow-hidden">
          <div className="festive-hero on-dark relative px-6 pt-7 text-center">
            <OrnamentMark className="absolute left-5 top-0 h-10 w-7 opacity-90" tone="red" />
            <OrnamentMark className="absolute right-5 top-0 h-12 w-7 opacity-90" tone="gold" />

            <ChristmasTreeIllustration className="mx-auto h-24 w-24 drop-shadow" />
            <h1 className="font-display mt-3 text-2xl font-extrabold tracking-tight text-[#FFFAF0] sm:text-[1.7rem]">
              PKA Christmas Bingo
            </h1>
            <p className="mt-2 pb-4 text-sm text-[#FFFAF0]/85">
              Gather your friends, discover shared answers, and complete your Christmas Bingo!
            </p>
            <SnowScallopBorder className="-mx-6 w-[calc(100%+3rem)]" />
          </div>

          <div className="p-6 pt-4">
            <p className="text-xs font-medium text-[var(--color-text-muted)]">
              Scan the event QR code with your phone camera, or paste your joining link below to
              enter the lobby.
            </p>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3" noValidate>
              <div>
                <label htmlFor={inputId} className="mb-1.5 block text-sm font-semibold">
                  Game Link or ID
                </label>
                <input
                  id={inputId}
                  type="text"
                  value={input}
                  required
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="Paste /join/... link or Game ID"
                  aria-invalid={error ? 'true' : undefined}
                  aria-describedby={error ? errId : undefined}
                  onChange={(e) => {
                    setInput(e.target.value);
                    if (error) setError(null);
                  }}
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-3 text-sm"
                />
                {error ? (
                  <p id={errId} role="alert" className="mt-1.5 text-xs font-medium text-[var(--color-danger)]">
                    {error}
                  </p>
                ) : null}
              </div>

              <button
                type="submit"
                className="btn-primary inline-flex min-h-12 w-full items-center justify-center gap-2 px-4 py-3 text-sm"
              >
                <span>Go to Lobby</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
