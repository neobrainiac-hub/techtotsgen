import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MaterialIcon } from '../ui';
import { PUBLIC_MOBILE_NAV_ITEMS } from './publicNavigation';

export function PublicMobileNav() {
  const [activeHref, setActiveHref] = useState('#top');

  useEffect(() => {
    const sectionItems = PUBLIC_MOBILE_NAV_ITEMS.filter((item) => item.kind === 'section');

    const updateActive = () => {
      const offset = 140;
      let current = sectionItems[0]?.href ?? '#top';
      for (const item of sectionItems) {
        const el = document.getElementById(item.href.replace('#', ''));
        if (el && el.getBoundingClientRect().top <= offset) {
          current = item.href;
        }
      }
      setActiveHref(current);
    };

    updateActive();
    window.addEventListener('scroll', updateActive, { passive: true });
    window.addEventListener('resize', updateActive);
    return () => {
      window.removeEventListener('scroll', updateActive);
      window.removeEventListener('resize', updateActive);
    };
  }, []);

  return (
    <nav
      aria-label="Public navigation"
      className="safe-bottom-nav fixed inset-x-3 bottom-3 z-40 md:hidden"
    >
      <div className="glass-panel-strong grid grid-cols-5 gap-0.5 rounded-[26px] px-1.5 py-1.5 shadow-[0_18px_48px_rgba(15,23,42,0.18)] dark:shadow-[0_18px_48px_rgba(0,0,0,0.55)]">
        {PUBLIC_MOBILE_NAV_ITEMS.map((item) => {
          const isActive = item.kind === 'section' && activeHref === item.href;
          const classes = `relative flex min-w-0 min-h-[3.25rem] flex-col items-center justify-center gap-0.5 rounded-[20px] px-0.5 py-1 font-label text-[10px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary ${
            isActive
              ? 'text-light-primary dark:text-dark-primary'
              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
          }`;

          const content = (
            <>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                  isActive ? 'bg-light-primary/10 dark:bg-dark-primary/20' : ''
                }`}
              >
                <MaterialIcon name={item.icon} filled={isActive} size="md" />
              </span>
              <span className="max-w-full truncate leading-tight">{item.label}</span>
            </>
          );

          if (item.kind === 'section') {
            return (
              <a
                key={item.id}
                href={item.href}
                aria-current={isActive ? 'location' : undefined}
                className={classes}
              >
                {content}
              </a>
            );
          }

          return (
            <Link key={item.id} to={item.href} className={classes}>
              {content}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
