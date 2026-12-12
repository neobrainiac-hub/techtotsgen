import { useState, type ReactNode } from 'react';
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
    <div className="min-h-screen flex bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      <AppSidebar drawerOpen={drawerOpen} onCloseDrawer={() => setDrawerOpen(false)} />

      <div className="flex-1 min-w-0 flex flex-col pb-20 lg:pb-0">
        <TopUtilityBar
          title={title}
          onOpenDrawer={() => setDrawerOpen(true)}
          primaryAction={primaryAction}
        />

        <div className="flex-1 w-full max-w-7xl mx-auto px-gutter-md lg:px-gutter-lg py-gutter-lg flex gap-gutter-lg items-start">
          <main className="flex-1 min-w-0">{children}</main>

          {rightRail && (
            <aside
              aria-label="Contextual rail"
              className="hidden xl:flex w-[300px] shrink-0 flex-col gap-gutter-md sticky top-24"
            >
              {rightRail}
            </aside>
          )}
        </div>
      </div>

      <MobileBottomNav />
    </div>
  );
}
