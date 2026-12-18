import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../../components/layout/AppShell';
import { FocusedShell } from '../../components/layout/FocusedShell';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  MaterialIcon,
  Tabs,
  ThemeToggle,
} from '../../components/ui';
import { isSupabaseConfigured } from '../../lib/supabase';
import { MODULE_REGISTRY } from './moduleRegistry';

interface ModuleFoundationPageProps {
  moduleId: keyof typeof MODULE_REGISTRY;
  shell?: 'app' | 'focused';
}

export function ModuleFoundationPage({
  moduleId,
  shell = 'app',
}: ModuleFoundationPageProps) {
  const meta = MODULE_REGISTRY[moduleId];
  const [activeTab, setActiveTab] = useState('overview');

  const content = (
    <div className="flex flex-col gap-gutter-lg max-w-4xl">
      <div className="flex flex-col gap-gutter-xs">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <Badge variant="neutral">{meta.phase}</Badge>
          {!isSupabaseConfigured && (
            <Badge variant="warning">Supabase environment pending</Badge>
          )}
        </div>
        <h2 className="font-headline text-headline-md md:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
          {meta.title}
        </h2>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {meta.subtitle}
        </p>
      </div>

      <Tabs
        activeId={activeTab}
        onChange={setActiveTab}
        items={[
          { id: 'overview', label: 'Module specification', icon: 'layers' },
          { id: 'design', label: 'Theme & components', icon: 'palette' },
        ]}
      />

      {activeTab === 'overview' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-stretch">
          <Card surface="low" className="flex flex-col gap-gutter-sm">
            <h3 className="font-title text-title-md">Planned capabilities</h3>
            <ul className="flex flex-col gap-gutter-xs">
              {meta.capabilities.map((cap) => (
                <li
                  key={cap}
                  className="flex items-start gap-gutter-xs font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  <MaterialIcon
                    name="check_circle"
                    size="sm"
                    className="text-light-primary dark:text-dark-primary mt-0.5 shrink-0"
                  />
                  <span>{cap}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card surface="low" className="flex flex-col justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <h3 className="font-title text-title-md">Stitch reference coverage</h3>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                This route is anchored in the responsive Phase 3 foundation and maps directly to:
              </p>
              <ul className="flex flex-col gap-1 pt-1">
                {meta.sourceScreens.map((screen) => (
                  <li
                    key={screen}
                    className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface"
                  >
                    {screen}
                  </li>
                ))}
              </ul>
            </div>

            {meta.primaryActionPath && meta.primaryActionLabel && (
              <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                <Link
                  to={meta.primaryActionPath}
                  className="inline-flex items-center gap-1.5 font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline"
                >
                  <span>{meta.primaryActionLabel}</span>
                  <MaterialIcon name="arrow_forward" size="sm" />
                </Link>
              </div>
            )}
          </Card>
        </div>
      ) : (
        <Card surface="low" className="flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-col gap-0.5">
              <h3 className="font-title text-title-md">Dual-mode theme parity</h3>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Toggle between refined daylight light mode and restrained charcoal dark mode across every token.
              </p>
            </div>
            <ThemeToggle showLabel />
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
            <Button variant="primary">Primary action</Button>
            <Button variant="secondary">Secondary action</Button>
            <Button variant="ghost">Ghost action</Button>
            <Badge variant="success">Verified</Badge>
            <Badge variant="numeric">12</Badge>
          </div>
        </Card>
      )}

      {shell === 'app' && (
        <EmptyState
          icon="construction"
          title={`${meta.title} connects in ${meta.phase.split('·')[0].trim()}`}
          description="The Phase 3 navigation shell, theme tokens, and route structure are ready. Live records and interactive workflows will be wired in the scheduled phase."
          action={
            <Link to="/">
              <Button variant="secondary">Return to public landing</Button>
            </Link>
          }
        />
      )}
    </div>
  );

  if (shell === 'focused') {
    return (
      <FocusedShell backTo="/" backLabel="Public landing">
        <div className="max-w-4xl w-full mx-auto">{content}</div>
      </FocusedShell>
    );
  }

  return (
    <AppShell
      title={meta.title}
      rightRail={
        <Card surface="low" className="flex flex-col gap-gutter-sm">
          <h3 className="font-title text-title-md">Build roadmap</h3>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Phase 8 Bible &amp; Learning Resources are active. Next up is Phase 9 (Profile, Settings &amp; Support).
          </p>
          <div className="pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1">
            <Link to="/bible" className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline">
              Explore Bible Hub
            </Link>
            <Link to="/bible/plans" className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline">
              Open Reading Plans
            </Link>
            <Link to="/resources" className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline">
              Browse Learning Resources
            </Link>
          </div>
        </Card>
      }
    >
      {content}
    </AppShell>
  );
}
