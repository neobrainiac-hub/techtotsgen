import type { ReactNode } from 'react';
import { OfflineIndicator } from '../ui';
import { AppSidebar } from './AppSidebar';
import { MobileBottomNav } from './MobileBottomNav';
import { TopUtilityBar } from './TopUtilityBar';

interface AppShellProps {
  title?: string;
  primaryAction?: ReactNode;
  /** Optional contextual column; only pass it on pages that genuinely need it. */
  rightRail?: ReactNode;
  children: ReactNode;
}

/**
 * Authenticated application frame: persistent desktop rail, global top bar,
 * workspace, optional contextual rail and the permanent mobile bottom bar.
 */
export function AppShell({ title, primaryAction, rightRail, children }: AppShellProps) {
  return (
    <div className="relative isolate min-h-dvh overflow-x-clip flex bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface">
      <div aria-hidden="true" className="app-ambient pointer-events-none fixed inset-0 -z-10" />

      <AppSidebar />

      <div className="flex-1 min-w-0 flex flex-col pb-mobile-nav-clearance">
        <TopUtilityBar title={title} primaryAction={primaryAction} />

        <div className="flex-1 w-full max-w-[1400px] mx-auto px-3 sm:px-gutter-md lg:px-gutter-lg py-gutter-md sm:py-gutter-lg flex flex-col xl:flex-row gap-gutter-lg items-start">
          <main className="w-full min-w-0 xl:flex-1">{children}</main>

          {rightRail && (
            <aside
              aria-label="Contextual rail"
              className="w-full xl:w-[300px] shrink-0 flex flex-col gap-gutter-md xl:sticky xl:top-[76px]"
            >
              {rightRail}
            </aside>
          )}
        </div>
      </div>

      <MobileBottomNav />
      <OfflineIndicator />
    </div>
  );
}
