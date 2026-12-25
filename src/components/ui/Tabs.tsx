import { MaterialIcon } from './MaterialIcon';

export interface TabItem {
  id: string;
  label: string;
  icon?: string;
  count?: number;
}

interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  variant?: 'underline' | 'segmented';
  className?: string;
}

export function Tabs({
  items,
  activeId,
  onChange,
  variant = 'underline',
  className = '',
}: TabsProps) {
  if (variant === 'segmented') {
    const usesGrid = className.includes('grid');
    return (
      <div
        role="tablist"
        className={`${usesGrid ? '' : 'inline-flex flex-wrap '}max-w-full items-center gap-1 p-1 rounded-xl bg-white/40 dark:bg-white/6 backdrop-blur-xl border border-white/60 dark:border-white/12 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] ${className}`}
      >
        {items.map((item) => {
          const isActive = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(item.id)}
              className={`inline-flex items-center justify-center gap-1.5 min-w-0 min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-lg font-label text-label-sm sm:text-label-md whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary ${
                isActive
                  ? 'bg-white/85 dark:bg-white/16 text-light-on-surface dark:text-white shadow-[0_6px_16px_-10px_rgba(15,23,42,0.4),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-white/35 dark:hover:bg-white/6'
              }`}
            >
              {item.icon && <MaterialIcon name={item.icon} size="sm" className="shrink-0" />}
              <span className="truncate">{item.label}</span>
              {typeof item.count === 'number' && (
                <span className="tabular-nums opacity-70 shrink-0">({item.count})</span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      className={`flex max-w-full items-center gap-gutter-md sm:gap-gutter-lg border-b border-light-outline-variant dark:border-dark-outline-variant overflow-x-auto no-scrollbar ${className}`}
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.id)}
            className={`inline-flex items-center gap-1.5 min-h-[44px] pb-2 border-b-2 font-label text-label-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-state-change focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary ${
              isActive
                ? 'border-light-primary dark:border-dark-primary text-light-on-surface dark:text-dark-on-surface'
                : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            {item.icon && (
              <MaterialIcon
                name={item.icon}
                size="sm"
                className={isActive ? 'text-light-primary dark:text-dark-primary' : ''}
              />
            )}
            <span>{item.label}</span>
            {typeof item.count === 'number' && (
              <span className="font-mono text-mono-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
