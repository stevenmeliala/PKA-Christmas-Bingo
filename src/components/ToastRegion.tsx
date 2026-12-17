import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { ToastContext, type ToastItem, type ToastTone } from '../hooks/useToast';
import { cn } from '../utils/cn';

const TOAST_TTL_MS = 5000;

function hasOpenModalDialog(): boolean {
  return Boolean(document.querySelector('dialog[open]'));
}

function announcePolitely(text: string, fallbackEl: HTMLElement | null): void {
  const nav = navigator as Navigator & { ariaNotify?: (msg: string) => void };
  if (typeof nav.ariaNotify === 'function') {
    nav.ariaNotify(text);
    return;
  }
  if (fallbackEl) {
    fallbackEl.textContent = '';
    window.setTimeout(() => {
      fallbackEl.textContent = text;
    }, 30);
  }
}

const TONE_STYLES: Record<ToastTone, string> = {
  info: 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]',
  success:
    'border-emerald-500/40 bg-[var(--color-primary-soft)] text-[var(--color-text)]',
  warning:
    'border-amber-500/40 bg-[var(--color-accent-soft)] text-[var(--color-text)]',
  error:
    'border-red-500/40 bg-[var(--color-danger-soft)] text-[var(--color-text)]',
};

function ToneIcon({ tone }: { tone: ToastTone }) {
  if (tone === 'success') {
    return <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />;
  }
  if (tone === 'warning') {
    return <TriangleAlert className="h-5 w-5 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />;
  }
  if (tone === 'error') {
    return <AlertCircle className="h-5 w-5 shrink-0 text-[var(--color-danger)]" aria-hidden="true" />;
  }
  return <Info className="h-5 w-5 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />;
}

function ToastCard({
  item,
  index,
  onDismiss,
}: {
  item: ToastItem;
  index: number;
  onDismiss: (id: string) => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);

  useEffect(() => {
    const el = cardRef.current as (HTMLDivElement & {
      showPopover?: () => void;
      hidePopover?: () => void;
    }) | null;
    if (!el) return;
    try {
      if (typeof el.showPopover === 'function') {
        el.showPopover();
      }
    } catch {
      // Fallback to fixed container positioning
    }
    return () => {
      try {
        if (typeof el.hidePopover === 'function') {
          el.hidePopover();
        }
      } catch {
        // Ignore
      }
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!pausedRef.current) {
        onDismiss(item.id);
      }
    }, TOAST_TTL_MS);
    return () => window.clearInterval(timer);
  }, [item.id, onDismiss]);

  const popoverAttrs = { popover: 'manual' } as Record<string, unknown>;

  return (
    <div
      ref={cardRef}
      {...popoverAttrs}
      onFocusCapture={() => {
        pausedRef.current = true;
      }}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          pausedRef.current = false;
        }
      }}
      style={{
        position: 'fixed',
        inset: 'auto 1rem auto 1rem',
        top: `${1 + index * 4.75}rem`,
        marginInline: 'auto',
        maxWidth: '28rem',
      }}
      className={cn(
        'pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 shadow-lg',
        TONE_STYLES[item.tone],
      )}
    >
      <ToneIcon tone={item.tone} />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-semibold leading-snug">{item.title}</p>
        {item.message ? (
          <p className="mt-0.5 text-[var(--color-text-muted)]">{item.message}</p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        aria-label="Close notification"
        className="inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-lg text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const queuedRef = useRef<ToastItem[]>([]);
  const liveRef = useRef<HTMLDivElement>(null);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const surfaceToast = useCallback((item: ToastItem) => {
    setToasts((prev) => [item, ...prev].slice(0, 3));
    const spoken = item.message ? `${item.title}. ${item.message}` : item.title;
    announcePolitely(spoken, liveRef.current);
  }, []);

  const notify = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const item: ToastItem = {
        ...toast,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      };
      if (hasOpenModalDialog()) {
        queuedRef.current.push(item);
        return;
      }
      surfaceToast(item);
    },
    [surfaceToast],
  );

  // Flush queued notifications once any open modal dialog closes
  useEffect(() => {
    const observer = new MutationObserver(() => {
      if (!hasOpenModalDialog() && queuedRef.current.length > 0) {
        const next = queuedRef.current.shift();
        if (next) {
          surfaceToast(next);
        }
      }
    });
    observer.observe(document.body, {
      attributes: true,
      subtree: true,
      attributeFilter: ['open'],
    });
    return () => observer.disconnect();
  }, [surfaceToast]);

  const value = useMemo(() => ({ notify, dismiss }), [notify, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <p className="visually-hidden">Notification announcements</p>
      <div
        ref={liveRef}
        aria-live="polite"
        aria-atomic="true"
        className="visually-hidden"
      />
      <div role="region" aria-label="Notifications" className="pointer-events-none">
        {toasts.map((item, idx) => (
          <ToastCard key={item.id} item={item} index={idx} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
