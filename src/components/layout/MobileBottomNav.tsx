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
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface grid grid-cols-5"
    >
      {items.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          end={item.path === '/bible'}
          className={({ isActive }) =>
            `min-h-[44px] flex flex-col items-center justify-center gap-0.5 font-label text-label-sm transition-colors duration-state-change ${
              isActive
                ? 'text-light-primary dark:text-dark-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <MaterialIcon name={item.icon} filled={isActive} size="lg" />
              <span>{item.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
