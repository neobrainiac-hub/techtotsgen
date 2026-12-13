import { NavLink, useLocation } from 'react-router-dom';
import { MaterialIcon } from '../ui';

const STANDARD_ITEMS = [
  { label: 'Home', path: '/home', icon: 'home' },
  { label: 'Discover', path: '/discover', icon: 'explore' },
  { label: 'Watch', path: '/watch', icon: 'play_circle' },
  { label: 'Clubs', path: '/communities', icon: 'groups' },
  { label: 'Profile', path: '/profile', icon: 'person' },
];

const BIBLE_ITEMS = [
  { label: 'Home', path: '/home', icon: 'home' },
  { label: 'Discover', path: '/discover', icon: 'explore' },
  { label: 'Bible', path: '/bible', icon: 'menu_book' },
  { label: 'Plans', path: '/bible/plans', icon: 'bookmark' },
  { label: 'Profile', path: '/profile', icon: 'person' },
];

export function MobileBottomNav() {
  const { pathname } = useLocation();
  const isBibleContext = pathname.startsWith('/bible');
  const items = isBibleContext ? BIBLE_ITEMS : STANDARD_ITEMS;

  return (
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 min-h-[3.75rem] safe-bottom-nav border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-sm grid grid-cols-5 px-1"
    >
      {items.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          end={item.path === '/bible'}
          className={({ isActive }) =>
            `min-h-[48px] py-1.5 px-0.5 flex flex-col items-center justify-center gap-0.5 font-label text-label-sm transition-colors duration-state-change min-w-0 ${
              isActive
                ? 'text-light-primary dark:text-dark-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <MaterialIcon name={item.icon} filled={isActive} size="lg" />
              <span className="truncate max-w-full">{item.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
