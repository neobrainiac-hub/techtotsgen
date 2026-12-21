import { useEffect, useState } from 'react';
import { MaterialIcon } from '../../../components/ui';

const ITEMS = [
  { id: 'overview', label: 'Overview', icon: 'grid_view' },
  { id: 'ecosystem', label: 'Ecosystem', icon: 'hub' },
  { id: 'how-it-works', label: 'Steps', icon: 'route' },
  { id: 'support', label: 'Contact', icon: 'chat_bubble' },
];

/**
 * Floating glass tab bar pinned to the bottom of the viewport on small screens.
 * Tracks which landing section is in view so the active tab stays accurate.
 */
export function LandingMobileNav() {
  const [active, setActive] = useState<string>(ITEMS[0].id);

  useEffect(() => {
    const sections = ITEMS.map((item) => document.getElementById(item.id)).filter(
      (section): section is HTMLElement => Boolean(section),
    );
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: '-38% 0px -48% 0px', threshold: [0.05, 0.25, 0.6] },
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  return (
    <nav
      aria-label="Landing sections"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] lg:hidden"
    >
      <div className="pointer-events-auto mx-auto flex max-w-md items-center gap-1 rounded-full border border-white/70 bg-white/75 p-1.5 shadow-[0_18px_45px_-20px_rgba(15,23,42,0.5)] backdrop-blur-2xl dark:border-white/10 dark:bg-[#0B0F17]/80">
        {ITEMS.map((item) => {
          const isActive = active === item.id;
          return (
            <a
              key={item.id}
              href={`#${item.id}`}
              aria-current={isActive ? 'true' : undefined}
              onClick={() => setActive(item.id)}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-full px-2 py-1.5 font-label text-[10.5px] transition-all duration-state-change ${
                isActive
                  ? 'bg-light-primary text-white shadow-sm dark:bg-dark-primary-container dark:text-white'
                  : 'text-light-on-surface-variant hover:text-light-on-surface dark:text-dark-on-surface-variant dark:hover:text-dark-on-surface'
              }`}
            >
              <MaterialIcon name={item.icon} filled={isActive} size="sm" />
              <span className="truncate">{item.label}</span>
            </a>
          );
        })}
      </div>
    </nav>
  );
}
