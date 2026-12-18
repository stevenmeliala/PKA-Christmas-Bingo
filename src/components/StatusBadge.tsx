import { CheckCircle2, Clock, FileEdit, Play, Trophy, XCircle } from 'lucide-react';
import type { GameStatus, SignatureRequestStatus } from '../types/domain';
import { cn } from '../utils/cn';

const GAME_STATUS_META: Record<
  GameStatus,
  { label: string; classes: string; icon: typeof FileEdit }
> = {
  draft: {
    label: 'Draft',
    classes:
      'border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]',
    icon: FileEdit,
  },
  lobby: {
    label: 'Lobby Open',
    classes:
      'border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]',
    icon: Clock,
  },
  running: {
    label: 'Live',
    classes:
      'border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]',
    icon: Play,
  },
  ended: {
    label: 'Ended',
    classes:
      'border-[var(--color-danger-border)] bg-[var(--color-danger-soft)] text-[var(--color-danger)]',
    icon: Trophy,
  },
};

export function GameStatusBadge({ status }: { status: GameStatus }) {
  const meta = GAME_STATUS_META[status];
  const Icon = meta.icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold',
        meta.classes,
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}

const REQUEST_STATUS_META: Record<
  SignatureRequestStatus,
  { label: string; classes: string; icon: typeof Clock }
> = {
  pending: {
    label: 'Pending',
    classes:
      'border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]',
    icon: Clock,
  },
  approved: {
    label: 'Approved',
    classes:
      'border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]',
    icon: CheckCircle2,
  },
  rejected: {
    label: 'Declined',
    classes:
      'border-[var(--color-danger-border)] bg-[var(--color-danger-soft)] text-[var(--color-danger)]',
    icon: XCircle,
  },
  cancelled: {
    label: 'Cancelled',
    classes:
      'border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]',
    icon: XCircle,
  },
  expired: {
    label: 'Expired',
    classes:
      'border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]',
    icon: Clock,
  },
};

export function RequestStatusBadge({ status }: { status: SignatureRequestStatus }) {
  const meta = REQUEST_STATUS_META[status];
  const Icon = meta.icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium',
        meta.classes,
      )}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
