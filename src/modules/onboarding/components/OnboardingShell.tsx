import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo, MaterialIcon, ThemeToggle } from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';

interface OnboardingShellProps {
  step: 1 | 2 | 3 | 4;
  children: ReactNode;
}

const STEP_WIDTHS: Record<1 | 2 | 3 | 4, string> = {
  1: 'w-1/4',
  2: 'w-2/4',
  3: 'w-3/4',
  4: 'w-full',
};

export function OnboardingShell({ step, children }: OnboardingShellProps) {
  const { isConfigured, user, signOut } = useAuth();

  return (
    <div className="min-h-dvh overflow-x-clip flex flex-col bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface">
      <header className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface/90 dark:bg-dark-surface/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-3 sm:px-gutter-md lg:px-gutter-lg py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2 sm:gap-gutter-md">
          <BrandLogo to="/" size="md" />

          <div className="hidden sm:flex items-center gap-gutter-sm">
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums whitespace-nowrap">
              Step {step} of 4
            </span>
            <div
              role="progressbar"
              aria-valuenow={step}
              aria-valuemin={1}
              aria-valuemax={4}
              aria-label={`Onboarding step ${step} of 4`}
              className="w-24 sm:w-28 h-1.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container-high overflow-hidden"
            >
              <div
                className={`${STEP_WIDTHS[step]} h-full bg-light-primary dark:bg-dark-primary rounded-full transition-all duration-surface-enter`}
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-gutter-sm shrink-0">
            <ThemeToggle />
            {user ? (
              <button
                type="button"
                onClick={() => void signOut()}
                className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface px-2.5 py-1.5 min-h-[38px] rounded-lg hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer whitespace-nowrap"
              >
                Sign out
              </button>
            ) : (
              <Link
                to="/auth/signin"
                className="inline-flex items-center font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface px-2.5 py-1.5 min-h-[38px] rounded-lg hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container whitespace-nowrap"
              >
                Sign in
              </Link>
            )}
          </div>
        </div>

        {/* Mobile step progress bar */}
        <div className="sm:hidden max-w-5xl mx-auto px-3 pb-2.5 flex items-center justify-between gap-gutter-sm">
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums whitespace-nowrap">
            Step {step} of 4
          </span>
          <div
            role="progressbar"
            aria-valuenow={step}
            aria-valuemin={1}
            aria-valuemax={4}
            aria-label={`Onboarding step ${step} of 4`}
            className="flex-1 h-1.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container-high overflow-hidden"
          >
            <div
              className={`${STEP_WIDTHS[step]} h-full bg-light-primary dark:bg-dark-primary rounded-full transition-all duration-surface-enter`}
            />
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-4 sm:p-gutter-md lg:p-gutter-lg gap-gutter-md">
        {!isConfigured && (
          <div className="w-full max-w-4xl p-gutter-sm px-gutter-md rounded-xl border border-light-warning/25 dark:border-dark-warning/30 bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container flex items-start gap-gutter-sm">
            <MaterialIcon name="info" size="md" className="mt-0.5 shrink-0" />
            <p className="font-body text-body-sm">
              Onboarding preview mode: steps validate inputs and transition locally. Connect{' '}
              <code className="font-mono text-mono-sm">VITE_SUPABASE_URL</code> and{' '}
              <code className="font-mono text-mono-sm">VITE_SUPABASE_ANON_KEY</code> to persist profiles to PostgreSQL.
            </p>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
