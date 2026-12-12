import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo, MaterialIcon, ThemeToggle } from '../../../components/ui';
import { isSupabaseConfigured } from '../../../lib/supabase';

interface AuthShellProps {
  backTo?: string;
  backLabel?: string;
  children: ReactNode;
}

export function AuthShell({
  backTo = '/',
  backLabel = 'Back to home',
  children,
}: AuthShellProps) {
  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      <header className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface">
        <div className="max-w-6xl mx-auto px-gutter-md lg:px-gutter-lg h-16 flex items-center justify-between gap-gutter-md">
          <BrandLogo to="/" size="md" />

          <div className="flex items-center gap-gutter-sm">
            <ThemeToggle />
            <Link
              to={backTo}
              className="inline-flex items-center gap-1.5 font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors whitespace-nowrap"
            >
              <span>{backLabel}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-gutter-md lg:p-gutter-lg gap-gutter-md">
        {!isSupabaseConfigured && (
          <div className="w-full max-w-4xl p-gutter-sm px-gutter-md rounded-lg border border-light-warning/30 dark:border-dark-warning/30 bg-light-warning-container/60 dark:bg-dark-warning-container/40 text-light-on-warning-container dark:text-dark-on-warning-container flex items-start gap-gutter-sm">
            <MaterialIcon name="info" size="md" className="mt-0.5 shrink-0" />
            <p className="font-body text-body-sm">
              Supabase environment credentials (<code className="font-mono text-mono-sm">VITE_SUPABASE_URL</code> and{' '}
              <code className="font-mono text-mono-sm">VITE_SUPABASE_ANON_KEY</code>) are not configured yet. Form
              validation and UI transitions are live, while account creation and sign-in persistence activate once
              configured.
            </p>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
