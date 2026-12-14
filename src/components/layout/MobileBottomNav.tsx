import { NavLink } from 'react-router-dom';
import { MaterialIcon } from '../ui';

const ITEMS = [
  { label: 'Home', path: '/home', icon: 'home' },
  { label: 'Explore', path: '/discover', icon: 'explore' },
  { label: 'Chat', path: '/messages', icon: 'chat_bubble' },
  { label: 'Learning', path: '/resources', icon: 'school' },
  { label: 'Profile', path: '/profile', icon: 'person' },
];

export function MobileBottomNav() {
  return (
    <nav
      aria-label="Primary navigation"
      className="lg:hidden fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 border-t border-light-outline-variant/80 dark:border-dark-outline-variant/80 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-xl safe-bottom-nav shadow-[0_-8px_24px_rgba(15,23,42,0.06)]"
    >
      {ITEMS.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          className={({ isActive }) =>
            `relative flex min-w-0 min-h-[3.75rem] flex-col items-center justify-center gap-1 px-1 pt-2 pb-1 font-label text-[10px] sm:text-label-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary ${
              isActive
                ? 'text-light-primary dark:text-dark-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`
          }
        >
          {({ isActive }) => (
            <>
              {isActive && <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-light-primary dark:bg-dark-primary" />}
              <MaterialIcon name={item.icon} filled={isActive} size="lg" />
              <span className="max-w-full truncate leading-tight">{item.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
