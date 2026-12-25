import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { MaterialIcon, ThemeToggle } from '../../../components/ui';
import { isSupabaseConfigured } from '../../../lib/supabase';

interface AuthShellProps {
  backTo?: string;
  backLabel?: string;
  showBack?: boolean;
  children: ReactNode;
}

export function AuthShell({
  backTo = '/',
  backLabel = 'Back to welcome',
  showBack = true,
  children,
}: AuthShellProps) {
  return (
    <div className="relative min-h-dvh overflow-x-clip flex flex-col bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(125%_85%_at_50%_-15%,#FFFFFF_0%,#F2F5FF_42%,#EDF1FF_68%,#F8FAFC_100%)] dark:bg-[radial-gradient(125%_85%_at_50%_-15%,#141C2C_0%,#0B0F17_52%,#070A10_100%)]" />
        <div className="absolute -left-40 -top-44 h-[26rem] w-[26rem] animate-aurora rounded-full bg-[#2563EB]/20 blur-[110px] dark:bg-[#2563EB]/30" />
        <div className="absolute -right-44 top-1/4 h-[28rem] w-[28rem] animate-aurora-reverse rounded-full bg-[#7C3AED]/[0.16] blur-[130px] dark:bg-[#7C3AED]/[0.24]" />
      </div>

      <header className="relative z-10 flex items-center justify-between gap-2 px-4 pt-4 sm:px-6 sm:pt-6">
        <ThemeToggle
          prominent
          className="border-light-outline/60 dark:border-dark-outline/70 bg-white/80 dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-sm backdrop-blur-sm hover:bg-white dark:hover:bg-dark-surface-container-highest"
        />
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {showBack && (
            <Link
              to={backTo}
              className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-full glass-chip font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors whitespace-nowrap"
            >
              <MaterialIcon name="arrow_back" size="sm" />
              <span className="hidden sm:inline">{backLabel}</span>
              <span className="sm:hidden">Back</span>
            </Link>
          )}
        </div>
      </header>

      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-10 gap-gutter-md">
        {!isSupabaseConfigured && (
          <div className="w-full max-w-xl p-gutter-sm px-gutter-md rounded-2xl border border-light-warning/25 dark:border-dark-warning/30 bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container flex items-start gap-gutter-sm">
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
