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
    <div className="min-h-dvh overflow-x-clip flex flex-col bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface">
      <header className="sticky top-0 z-30 h-14 sm:h-16 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface/90 dark:bg-dark-surface/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto h-full px-3 sm:px-gutter-md lg:px-gutter-lg flex items-center justify-between gap-2 sm:gap-gutter-md">
          <BrandLogo to="/" size="md" />

          <div className="flex items-center gap-1.5 sm:gap-gutter-sm shrink-0">
            {rightSlot}
            <ThemeToggle />
            <Link
              to={backTo}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-lg font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors whitespace-nowrap"
            >
              <MaterialIcon name="arrow_back" size="sm" />
              <span className="hidden sm:inline">{backLabel}</span>
              <span className="sm:hidden">Back</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col justify-center px-3 sm:px-gutter-md lg:px-gutter-lg py-gutter-md sm:py-gutter-xl">
        {children}
      </main>
    </div>
  );
}
