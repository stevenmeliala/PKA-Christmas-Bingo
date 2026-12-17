import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, ExternalLink, QrCode } from 'lucide-react';

interface QrCodeCardProps {
  gameId: string;
  gameTitle: string;
}

export function QrCodeCard({ gameId, gameTitle }: QrCodeCardProps) {
  const joinUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/join/${gameId}`
      : `/join/${gameId}`;

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(joinUrl, {
      width: 512,
      margin: 2,
      color: {
        dark: '#1c1917',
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

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    const slug = gameTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'bingo';
    link.download = `${slug}-join-qr.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <section
      aria-labelledby="qr-heading"
      className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-sm"
    >
      <div className="flex items-center gap-2">
        <QrCode className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
        <h2 id="qr-heading" className="text-base font-bold">
          Participant Joining QR Code
        </h2>
      </div>
      <p className="mt-1 text-xs text-[var(--color-text-muted)]">
        Display this QR code on a projector or print it out. Participants scan with their
        phone camera to register.
      </p>

      <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <div className="shrink-0 overflow-hidden rounded-2xl border border-[var(--color-border)] bg-white p-3">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR code to join ${gameTitle}`}
              width={180}
              height={180}
              className="h-44 w-44"
            />
          ) : (
            <div className="flex h-44 w-44 items-center justify-center text-xs text-stone-500">
              Generating QR...
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p className="text-xs font-semibold text-[var(--color-text-muted)]">
              Joining URL
            </p>
            <p className="mt-1 break-all rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-3 py-2 font-mono text-xs">
              {joinUrl}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--color-surface-muted)]"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                  <span>Copied URL</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>Copy Link</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!qrDataUrl}
              onClick={handleDownload}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--color-surface-muted)] disabled:opacity-50"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download QR</span>
            </button>

            <a
              href={joinUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--color-surface-muted)]"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              <span>Preview</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
