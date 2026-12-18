import { Wifi, WifiOff } from 'lucide-react';
import type { ConnectionState } from '../hooks/useRealtimeGame';
import { cn } from '../utils/cn';

export function ConnectionBadge({
  state,
  onDark = false,
}: {
  state: ConnectionState;
  onDark?: boolean;
}) {
  const isConnected = state === 'connected';
  const isDisconnected = state === 'disconnected';
  const label =
    state === 'connected'
      ? 'Live'
      : state === 'connecting'
        ? 'Connecting'
        : state === 'reconnecting'
          ? 'Syncing'
          : 'Offline';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        onDark
          ? isConnected
            ? 'border-[#FFFAF0]/35 bg-[#0C351C]/75 text-[#FFFAF0]'
            : !isDisconnected
              ? 'border-[#D4A72C]/70 bg-[#D4A72C]/20 text-[#FCE9A8]'
              : 'border-[#FCA5A5]/60 bg-[#7F1D1D]/85 text-[#FFFAF0]'
          : isConnected
            ? 'border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]'
            : !isDisconnected
              ? 'border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
              : 'border-[var(--color-danger-border)] bg-[var(--color-danger-soft)] text-[var(--color-danger)]',
      )}
      aria-label={`Realtime status: ${label}`}
    >
      {isDisconnected ? (
        <WifiOff className="h-3 w-3" aria-hidden="true" />
      ) : (
        <Wifi className="h-3 w-3" aria-hidden="true" />
      )}
      <span>{label}</span>
    </span>
  );
}
