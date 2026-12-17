export function formatElapsed(startedAt: string | null, targetIso: string): string {
  if (!startedAt) {
    return formatClockTime(targetIso);
  }
  const startMs = Date.parse(startedAt);
  const endMs = Date.parse(targetIso);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
    return '--:--';
  }
  const totalSeconds = Math.max(0, Math.floor((endMs - startMs) / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function formatClockTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '--:--';
  }
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatRemainingSeconds(expiresAt: string, nowMs: number): number {
  const expMs = Date.parse(expiresAt);
  if (Number.isNaN(expMs)) {
    return 0;
  }
  return Math.max(0, Math.ceil((expMs - nowMs) / 1000));
}
