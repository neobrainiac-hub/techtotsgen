import { useState, type ReactNode } from 'react';
import { OfflineIndicator } from '../ui';
import { AppSidebar } from './AppSidebar';
import { MobileBottomNav } from './MobileBottomNav';
import { TopUtilityBar } from './TopUtilityBar';

interface AppShellProps {
  title?: string;
  primaryAction?: ReactNode;
  rightRail?: ReactNode;
  children: ReactNode;
}

export function AppShell({ title, primaryAction, rightRail, children }: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="min-h-dvh overflow-x-clip flex bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface">
      <AppSidebar drawerOpen={drawerOpen} onCloseDrawer={() => setDrawerOpen(false)} />

      <div className="flex-1 min-w-0 flex flex-col pb-mobile-nav-clearance">
        <TopUtilityBar
          title={title}
          onOpenDrawer={() => setDrawerOpen(true)}
          primaryAction={primaryAction}
        />

        <div className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-gutter-md lg:px-gutter-xl py-gutter-md sm:py-gutter-lg flex flex-col xl:flex-row gap-gutter-lg items-start">
          <main className="w-full min-w-0 xl:flex-1">{children}</main>

          {rightRail && (
            <aside
              aria-label="Contextual rail"
              className="w-full xl:w-[310px] shrink-0 flex flex-col gap-gutter-md xl:sticky xl:top-24"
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
