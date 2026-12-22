import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useNotificationCenter } from '../../contexts/NotificationCenterContext';
import {
  NAV_DESTINATIONS,
  UTILITY_NAV_LINKS,
  resolveActiveDestination,
} from './navigationConfig';
import { Avatar, BrandLogo, MaterialIcon, UnreadBadge } from '../ui';

const EXPANDED_STORAGE_KEY = 'techtotsgen-rail-expanded';

function readInitialExpanded(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(EXPANDED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * Persistent desktop rail. Collapsed it is a 76px icon strip; expanded it reveals
 * destination labels plus the active destination's sections. There is no drawer
 * variant: below the lg breakpoint the mobile bottom bar is the navigation.
 */
export function AppSidebar() {
  const [expanded, setExpanded] = useState<boolean>(readInitialExpanded);
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { user, profile, isConfigured, signOut } = useAuth();
  const { unreadMessages } = useNotificationCenter();
  const [signingOut, setSigningOut] = useState(false);

  const activeDestination = resolveActiveDestination(pathname);
  const currentLocation = `${pathname}${search}`;
  const displayName =
    profile?.displayName || profile?.username || user?.email || 'Guest Explorer';

  useEffect(() => {
    try {
      window.localStorage.setItem(EXPANDED_STORAGE_KEY, String(expanded));
    } catch {
      // Persisting the rail width is a nicety; ignore storage failures.
    }
  }, [expanded]);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      navigate('/auth/signin', { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  const destinationClasses = (isActive: boolean) =>
    `group/dest relative flex items-center gap-3 min-h-[44px] rounded-lg font-label text-label-lg transition-colors duration-state-change focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60 ${
      expanded ? 'px-3' : 'px-0 justify-center'
    } ${
      isActive
        ? 'bg-light-secondary-container dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary font-semibold'
        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface'
    }`;

  return (
    <aside
      aria-label="Primary navigation"
      className={`hidden lg:flex shrink-0 flex-col h-dvh sticky top-0 self-start border-r border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-lowest transition-[width] duration-200 ease-state-change ${
        expanded ? 'w-[252px]' : 'w-[76px]'
      }`}
    >
      <div
        className={`flex items-center h-16 shrink-0 border-b border-light-outline-variant dark:border-dark-outline-variant ${
          expanded ? 'px-4 justify-between gap-2' : 'justify-center'
        }`}
      >
        <BrandLogo to="/home" size="md" showWordmark={expanded} />
        {expanded && (
          <button
            type="button"
            onClick={() => setExpanded(false)}
            aria-label="Collapse navigation"
            aria-expanded={true}
            className="inline-flex items-center justify-center w-8 h-8 rounded-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer transition-colors"
          >
            <MaterialIcon name="chevron_left" size="md" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto overflow-x-visible px-2.5 py-gutter-md flex flex-col gap-1">
        {NAV_DESTINATIONS.map((destination) => {
          const isActive = activeDestination === destination.id;
          const showSections = expanded && isActive && destination.sections.length > 0;

          return (
            <div key={destination.id} className="relative">
              <NavLink
                to={destination.path}
                end={destination.path === '/home'}
                className={destinationClasses(isActive)}
                aria-current={isActive ? 'page' : undefined}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-light-primary dark:bg-dark-primary"
                  />
                )}
                <span className="relative inline-flex shrink-0">
                  <MaterialIcon name={destination.icon} filled={isActive} size="lg" />
                  {destination.tracksUnreadMessages && !expanded && (
                    <UnreadBadge
                      count={unreadMessages}
                      className="absolute -top-1.5 -right-2.5 pointer-events-none"
                    />
                  )}
                </span>

                {expanded ? (
                  <span className="flex-1 min-w-0 truncate">{destination.label}</span>
                ) : (
                  <span className="pointer-events-none absolute left-[62px] z-40 whitespace-nowrap rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-inverse-surface dark:bg-dark-surface-container-high px-2 py-1 font-label text-label-md text-light-inverse-on-surface dark:text-dark-on-surface opacity-0 shadow-md transition-opacity group-hover/dest:opacity-100">
                    {destination.label}
                  </span>
                )}

                {destination.tracksUnreadMessages && expanded && (
                  <UnreadBadge count={unreadMessages} className="ml-auto" />
                )}
              </NavLink>

              {showSections && (
                <div className="mt-1 mb-2 ml-[26px] pl-3 border-l border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-0.5">
                  {destination.sections.map((section) => {
                    const sectionActive =
                      currentLocation === section.path ||
                      (section.path === destination.path && currentLocation === destination.path);

                    return (
                      <NavLink
                        key={section.path}
                        to={section.path}
                        className={`flex items-center min-h-[32px] px-2 rounded-md font-label text-label-md transition-colors ${
                          sectionActive
                            ? 'text-light-primary dark:text-dark-primary font-semibold'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                        }`}
                      >
                        <span className="truncate">{section.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-gutter-sm flex flex-col gap-1">
        {UTILITY_NAV_LINKS.map((link) => (
          <NavLink
            key={link.path}
            to={link.path}
            className={({ isActive }) =>
              `group/dest relative flex items-center gap-3 min-h-[40px] rounded-lg font-label text-label-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60 ${
                expanded ? 'px-3' : 'px-0 justify-center'
              } ${
                isActive
                  ? 'bg-light-secondary-container dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary font-semibold'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <MaterialIcon
                  name={link.label === 'Settings' ? 'settings' : 'help'}
                  filled={isActive}
                  size="md"
                  className="shrink-0"
                />
                {expanded ? (
                  <span className="truncate">{link.label}</span>
                ) : (
                  <span className="pointer-events-none absolute left-[62px] z-40 whitespace-nowrap rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-inverse-surface dark:bg-dark-surface-container-high px-2 py-1 font-label text-label-md text-light-inverse-on-surface dark:text-dark-on-surface opacity-0 shadow-md transition-opacity group-hover/dest:opacity-100">
                    {link.label}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}

        <div
          className={`mt-1 pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center ${
            expanded ? 'gap-2 justify-between px-1' : 'flex-col gap-1.5'
          }`}
        >
          {expanded ? (
            <>
              <button
                type="button"
                onClick={() => navigate('/profile')}
                className="flex items-center gap-2 min-w-0 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60 cursor-pointer"
                aria-label={`Open profile for ${displayName}`}
              >
                <Avatar src={profile?.avatarUrl} name={displayName} size="sm" />
                <span className="flex flex-col min-w-0 text-left">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                    {displayName}
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {profile?.username ? `@${profile.username}` : 'Preview mode'}
                  </span>
                </span>
              </button>

              {user ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  aria-label="Sign out"
                  title="Sign out"
                  className="inline-flex items-center justify-center w-8 h-8 shrink-0 rounded-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer transition-colors disabled:opacity-50"
                >
                  <MaterialIcon name="logout" size="md" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/auth/signin')}
                  aria-label="Sign in"
                  title="Sign in"
                  className="inline-flex items-center justify-center w-8 h-8 shrink-0 rounded-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer transition-colors"
                >
                  <MaterialIcon name="login" size="md" />
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => navigate('/profile')}
                aria-label={`Open profile for ${displayName}`}
                className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60 cursor-pointer"
              >
                <Avatar src={profile?.avatarUrl} name={displayName} size="sm" />
              </button>
              <button
                type="button"
                onClick={() => setExpanded(true)}
                aria-label="Expand navigation"
                aria-expanded={false}
                className="inline-flex items-center justify-center w-8 h-8 rounded-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer transition-colors"
              >
                <MaterialIcon name="chevron_right" size="md" />
              </button>
            </>
          )}
        </div>

        {!isConfigured && (
          <span className="sr-only">Preview mode: Supabase is not configured.</span>
        )}
      </div>
    </aside>
  );
}
