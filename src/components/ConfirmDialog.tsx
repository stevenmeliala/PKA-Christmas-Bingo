import { ModalDialog } from './ModalDialog';
import { cn } from '../utils/cn';

interface ConfirmDialogProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  loading?: boolean;
}

export function ConfirmDialog({
  open,
  onCancel,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'primary',
  loading = false,
}: ConfirmDialogProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onCancel}
      title={title}
      description={description}
      closedBy={loading ? 'none' : 'closerequest'}
    >
      <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
        <button
          type="button"
          autoFocus
          disabled={loading}
          onClick={onCancel}
          className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-muted)] disabled:opacity-60"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={onConfirm}
          className={cn(
            'inline-flex min-h-12 items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-60',
            tone === 'danger'
              ? 'bg-red-600 hover:bg-red-700'
              : 'bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)]',
          )}
        >
          {loading ? 'Please wait...' : confirmLabel}
        </button>
      </div>
    </ModalDialog>
  );
}
