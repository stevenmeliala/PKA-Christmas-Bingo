import { Wifi, WifiOff } from 'lucide-react';
import type { ConnectionState } from '../hooks/useRealtimeGame';
import { cn } from '../utils/cn';

export function ConnectionBadge({ state }: { state: ConnectionState }) {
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
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium',
        isConnected &&
          'border-emerald-500/30 bg-[var(--color-primary-soft)] text-[var(--color-primary)]',
        !isConnected &&
          !isDisconnected &&
          'border-amber-500/30 bg-[var(--color-accent-soft)] text-[var(--color-accent)]',
        isDisconnected &&
          'border-red-500/30 bg-[var(--color-danger-soft)] text-[var(--color-danger)]',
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
