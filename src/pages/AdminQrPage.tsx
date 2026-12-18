import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, Copy, Maximize2, Minimize2, Trophy, Users } from 'lucide-react';
import QRCode from 'qrcode';
import {
  ChristmasTreeIllustration,
  FestiveBackdrop,
  HollyAccent,
  Snowfall,
} from '../components/ChristmasDecor';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { getAdminGame } from '../features/admin/adminService';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { getErrorMessage } from '../lib/errors';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Game } from '../types/domain';

export function AdminQrPage() {
  const { gameId } = useParams<{ gameId: string }>();
  const navigate = useNavigate();
  const [game, setGame] = useState<Game | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const prevStatusRef = useRef<Game['status'] | null>(null);

  const joinUrl =
    typeof window !== 'undefined' && gameId
      ? `${window.location.origin}/join/${gameId}`
      : '';

  useDocumentTitle(game ? `Join QR — ${game.title}` : 'Join QR Code');

  useEffect(() => {
    if (!gameId) return;
    let active = true;
    setLoading(true);
    setError(null);
    getAdminGame(gameId)
      .then((g) => {
        if (active) setGame(g);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [gameId]);

  useEffect(() => {
    if (!gameId || !isSupabaseConfigured || !supabase) return;

    const channel = supabase
      .channel(`admin:qr:${gameId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'games', filter: `id=eq.${gameId}` },
        (payload) => {
          if (payload.new) {
            setGame(payload.new as Game);
          }
        },
      )
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [gameId]);

  useEffect(() => {
    const status = game?.status ?? null;
    if (prevStatusRef.current !== null && prevStatusRef.current !== 'running' && status === 'running' && gameId) {
      navigate(`/admin/games/${gameId}/leaderboard`, { replace: true });
    }
    prevStatusRef.current = status;
  }, [game?.status, gameId, navigate]);

  useEffect(() => {
    if (!joinUrl) return;
    let active = true;
    QRCode.toDataURL(joinUrl, {
      width: 1024,
      margin: 2,
      color: {
        dark: '#14532d',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [joinUrl]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleCopy = async () => {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if fullscreen blocked
    }
  };

  if (loading) {
    return (
      <main id="main-content" tabIndex={-1} className="flex min-h-dvh items-center justify-center px-4">
        <FestiveBackdrop />
        <LoadingSpinner label="Preparing QR screen..." />
      </main>
    );
  }

  if (error || !game) {
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-md px-4 py-12">
        <FestiveBackdrop />
        <ErrorBanner message={error ?? 'Game not found.'} />
      </main>
    );
  }

  return (
    <div className="relative flex min-h-dvh flex-col px-4 py-4 sm:px-6 sm:py-6">
      <FestiveBackdrop />
      <Snowfall />

      <div className="mx-auto flex w-full max-w-5xl items-center justify-end gap-2">
        <div className="flex items-center gap-2">
          <Link
            to={`/admin/games/${game.id}/leaderboard`}
            className="btn-secondary inline-flex min-h-10 items-center gap-1.5 px-3 py-1.5 text-xs"
          >
            <Trophy className="h-3.5 w-3.5 text-[var(--color-accent-text)]" aria-hidden="true" />
            <span>Leaderboard</span>
          </Link>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="btn-secondary inline-flex min-h-10 items-center gap-1.5 px-3 py-1.5 text-xs"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[var(--color-primary-text)]" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy Link</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="btn-secondary inline-flex min-h-10 items-center gap-1.5 px-3 py-1.5 text-xs"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
          </button>
        </div>
      </div>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center py-6 text-center"
      >
        <ChristmasTreeIllustration className="h-16 w-16" />
        <p className="mt-2 text-xs font-extrabold uppercase tracking-[0.2em] text-[var(--color-danger)]">
          Scan to Join
        </p>
        <div className="mt-1 flex items-center justify-center gap-2">
          <HollyAccent className="h-5 w-7 shrink-0" />
          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            {game.title}
          </h1>
          <HollyAccent className="h-5 w-7 shrink-0" />
        </div>

        <div className="mt-6 rounded-3xl border-2 border-[var(--color-gold)] bg-white p-5 shadow-lg sm:p-7">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR code to join ${game.title}`}
              className="h-[min(70vw,400px)] w-[min(70vw,400px)]"
            />
          ) : (
            <div className="flex h-[min(70vw,400px)] w-[min(70vw,400px)] items-center justify-center text-sm text-[#4E5C52]">
              Generating QR...
            </div>
          )}
        </div>

        <p className="mt-5 max-w-full break-all rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 font-mono text-sm font-semibold sm:text-base">
          {joinUrl}
        </p>

        <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[var(--color-accent-border)] bg-[var(--color-primary-soft)] px-4 py-2 text-sm font-bold text-[var(--color-primary-text)]">
          <Users className="h-4 w-4" aria-hidden="true" />
          <span className="tabular-nums">{game.participant_count} joined</span>
        </div>
      </main>
    </div>
  );
}
