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
    <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.65rem,env(safe-area-inset-bottom,0px))] pointer-events-none">
      <nav
        aria-label="Primary navigation"
        className="glass-dock pointer-events-auto mx-auto max-w-md rounded-2xl px-1.5 py-1"
      >
        <div className="grid grid-cols-5 gap-0.5">
          {MOBILE_NAV_DESTINATIONS.map((destination) => {
            const isActive = activeDestination === destination.id;

            return (
              <NavLink
                key={destination.id}
                to={destination.path}
                end={destination.path === '/home'}
                aria-current={isActive ? 'page' : undefined}
                className={`relative min-h-[48px] py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 font-label text-[10.5px] sm:text-label-sm tracking-tight transition-all duration-150 min-w-0 ${
                  isActive
                    ? 'bg-white/50 dark:bg-white/12 text-light-primary dark:text-dark-primary font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-white/30 dark:hover:bg-white/6 active:scale-95'
                }`}
              >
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
    </div>
  );
}
