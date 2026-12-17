import { Database } from 'lucide-react';

export function ConfigMissingView() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-4 py-12">
      <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-sm">
        <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
          <Database className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold tracking-tight">
          Supabase configuration required
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-muted)]">
          This application requires a Supabase project for authentication, PostgreSQL RPCs,
          Row Level Security, and real-time updates.
        </p>
        <div className="mt-4 rounded-2xl bg-[var(--color-surface-muted)] p-4 text-xs font-mono leading-relaxed">
          <p>VITE_SUPABASE_URL=https://your-project-ref.supabase.co</p>
          <p>VITE_SUPABASE_ANON_KEY=your-supabase-anon-key</p>
        </div>
        <p className="mt-4 text-sm text-[var(--color-text-muted)]">
          Copy <code>.env.example</code> to <code>.env</code>, apply the SQL migrations in{' '}
          <code>supabase/migrations/</code>, and restart the dev server. See{' '}
          <code>README.md</code> for full instructions.
        </p>
      </div>
    </main>
  );
}
