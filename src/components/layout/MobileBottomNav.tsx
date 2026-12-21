import { NavLink, useLocation } from 'react-router-dom';
import { useNotificationCenter } from '../../contexts/NotificationCenterContext';
import { MaterialIcon, UnreadBadge } from '../ui';

const STANDARD_ITEMS = [
  { label: 'Home', path: '/home', icon: 'home' },
  { label: 'Explore', path: '/discover', icon: 'explore' },
  { label: 'Chat', path: '/messages', icon: 'chat' },
  { label: 'Learning', path: '/watch', icon: 'school' },
  { label: 'Profile', path: '/profile', icon: 'person' },
];

const BIBLE_ITEMS = [
  { label: 'Home', path: '/home', icon: 'home' },
  { label: 'Explore', path: '/discover', icon: 'explore' },
  { label: 'Bible', path: '/bible', icon: 'menu_book' },
  { label: 'Plans', path: '/bible/plans', icon: 'bookmark' },
  { label: 'Profile', path: '/profile', icon: 'person' },
];

export function MobileBottomNav() {
  const { pathname } = useLocation();
  const { unreadMessages } = useNotificationCenter();
  const isBibleContext = pathname.startsWith('/bible');
  const items = isBibleContext ? BIBLE_ITEMS : STANDARD_ITEMS;

  return (
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 min-h-[56px] safe-bottom-nav border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-md grid grid-cols-5 px-0.5"
    >
      {items.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          end={item.path === '/bible'}
          className={({ isActive }) =>
            `min-h-[48px] py-1.5 px-0 flex flex-col items-center justify-center gap-0.5 font-label text-[10.5px] sm:text-label-sm tracking-tight transition-colors duration-state-change min-w-0 ${
              isActive
                ? 'text-light-primary dark:text-dark-primary font-semibold'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <span className="relative inline-flex">
                <MaterialIcon name={item.icon} filled={isActive} size="md" />
                {item.path === '/messages' && (
                  <UnreadBadge
                    count={unreadMessages}
                    className="absolute -top-1.5 -right-3 pointer-events-none"
                  />
                )}
              </span>
              <span className="truncate max-w-full px-0.5">{item.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
