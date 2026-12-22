import { NavLink, useLocation } from 'react-router-dom';
import { useNotificationCenter } from '../../contexts/NotificationCenterContext';
import { MOBILE_NAV_DESTINATIONS, resolveActiveDestination } from './navigationConfig';
import { MaterialIcon, UnreadBadge } from '../ui';

/**
 * Permanent mobile navigation: the same five destinations as the desktop rail,
 * fixed to the bottom of the viewport with safe-area padding. There is no
 * hamburger and no context-dependent variant of this bar.
 */
export function MobileBottomNav() {
  const { pathname } = useLocation();
  const { unreadMessages } = useNotificationCenter();
  const activeDestination = resolveActiveDestination(pathname);

  return (
    <nav
      aria-label="Primary navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-md safe-bottom-nav"
    >
      <div className="grid grid-cols-5">
        {MOBILE_NAV_DESTINATIONS.map((destination) => {
          const isActive = activeDestination === destination.id;

          return (
            <NavLink
              key={destination.id}
              to={destination.path}
              end={destination.path === '/home'}
              aria-current={isActive ? 'page' : undefined}
              className={`relative min-h-[52px] py-1.5 px-0.5 flex flex-col items-center justify-center gap-0.5 font-label text-[10.5px] sm:text-label-sm tracking-tight transition-colors duration-state-change min-w-0 ${
                isActive
                  ? 'text-light-primary dark:text-dark-primary font-semibold'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant active:text-light-on-surface dark:active:text-dark-on-surface'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/2 -translate-x-1/2 h-[2px] w-8 rounded-b-full bg-light-primary dark:bg-dark-primary"
                />
              )}
              <span className="relative inline-flex">
                <MaterialIcon name={destination.icon} filled={isActive} size="md" />
                {destination.tracksUnreadMessages && (
                  <UnreadBadge
                    count={unreadMessages}
                    className="absolute -top-1.5 -right-3 pointer-events-none"
                  />
                )}
              </span>
              <span className="truncate max-w-full px-0.5">{destination.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
