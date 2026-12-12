import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo, MaterialIcon, ThemeToggle } from '../ui';

interface FocusedShellProps {
  backTo?: string;
  backLabel?: string;
  rightSlot?: ReactNode;
  children: ReactNode;
}

export function FocusedShell({
  backTo = '/',
  backLabel = 'Back to home',
  rightSlot,
  children,
}: FocusedShellProps) {
  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      <header className="h-16 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface">
        <div className="max-w-6xl mx-auto px-gutter-md lg:px-gutter-lg h-full flex items-center justify-between gap-gutter-md">
          <BrandLogo to="/" size="md" />

          <div className="flex items-center gap-gutter-sm">
            {rightSlot}
            <ThemeToggle />
            <Link
              to={backTo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors whitespace-nowrap"
            >
              <MaterialIcon name="arrow_back" size="sm" />
              <span>{backLabel}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col justify-center px-gutter-md lg:px-gutter-lg py-gutter-xl">
        {children}
      </main>
    </div>
  );
}
