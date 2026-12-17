import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type ThemePreference } from '../hooks/useTheme';
import { cn } from '../utils/cn';

export function ThemeToggle() {
  const { preference, systemScheme, setTheme } = useTheme();

  const options: Array<{
    value: ThemePreference;
    label: string;
    detail?: string;
    icon: typeof Sun;
  }> = [
    {
      value: 'system',
      label: 'System',
      detail: systemScheme === 'dark' ? 'Dark' : 'Light',
      icon: Monitor,
    },
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
  ];

  return (
    <fieldset className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <legend className="px-1 text-sm font-semibold text-[var(--color-text)]">
        Appearance
      </legend>
      <p className="mb-3 text-xs text-[var(--color-text-muted)]">
        Follows your device theme by default, or pick a preferred mode.
      </p>
      <div className="grid grid-cols-3 gap-2">
        {options.map((opt) => {
          const Icon = opt.icon;
          const selected = preference === opt.value;
          const inputId = `theme-${opt.value}`;
          return (
            <div key={opt.value}>
              <input
                type="radio"
                id={inputId}
                name="theme-preference"
                value={opt.value}
                checked={selected}
                onChange={() => setTheme(opt.value)}
                className="visually-hidden"
              />
              <label
                htmlFor={inputId}
                className={cn(
                  'flex min-h-12 cursor-pointer flex-col items-center justify-center rounded-xl border px-2 py-2 text-center text-xs font-medium transition-colors',
                  selected
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[var(--color-text)] hover:border-[var(--color-text-muted)]',
                )}
              >
                <Icon className="mb-1 h-4 w-4" aria-hidden="true" />
                <span>{opt.label}</span>
                {opt.detail ? (
                  <span className="text-[11px] font-normal text-[var(--color-text-muted)]">
                    ({opt.detail})
                  </span>
                ) : null}
              </label>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
