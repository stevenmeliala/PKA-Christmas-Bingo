import { Loader2 } from 'lucide-react';
import { cn } from '../utils/cn';

export function LoadingSpinner({
  label = 'Loading...',
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      className={cn(
        'flex flex-col items-center justify-center gap-3 py-12 text-sm text-[var(--color-text-muted)]',
        className,
      )}
    >
      <Loader2 className="spinner-icon h-7 w-7 text-[var(--color-primary-text)]" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
