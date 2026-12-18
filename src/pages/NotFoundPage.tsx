import { Link } from 'react-router-dom';
import { FestiveBackdrop, SnowflakeMark } from '../components/ChristmasDecor';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export function NotFoundPage() {
  useDocumentTitle('Page Not Found');

  return (
    <div className="relative min-h-dvh">
      <FestiveBackdrop />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-12 text-center"
      >
        <div className="festive-card overflow-hidden">
          <div className="festive-ribbon" aria-hidden="true" />
          <div className="p-6">
            <SnowflakeMark className="mx-auto mb-2 h-8 w-8 text-[var(--color-primary-text)]" />
            <p className="font-mono text-3xl font-extrabold text-[var(--color-primary-text)]">
              404
            </p>
            <h1 className="font-display mt-2 text-xl font-bold">Page not found</h1>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
              Check the joining link or QR code and try again.
            </p>
            <Link
              to="/"
              className="btn-primary mt-5 inline-flex min-h-11 items-center justify-center px-5 py-2 text-sm"
            >
              Go Home
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
