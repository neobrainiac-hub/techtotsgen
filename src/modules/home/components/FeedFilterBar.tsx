interface FeedFilterItem {
  id: string;
  label: string;
}

interface FeedFilterBarProps {
  items: FeedFilterItem[];
  activeId: string;
  onChange: (id: string) => void;
}

/**
 * Frosted pill bar that switches the home feed. It sits at the very top of the
 * feed column so the glass reads against the page rather than a card edge.
 */
export function FeedFilterBar({ items, activeId, onChange }: FeedFilterBarProps) {
  return (
    <div
      role="tablist"
      aria-label="Feed filter"
      className="inline-flex max-w-full items-center gap-1 p-1 rounded-full border border-white/60 bg-white/45 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_14px_34px_-28px_rgba(15,23,42,0.5)] overflow-x-auto no-scrollbar dark:border-white/10 dark:bg-white/5 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_16px_40px_-28px_rgba(0,0,0,0.9)]"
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
            className={`inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-full px-3.5 font-label text-label-md transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary ${
              isActive
                ? 'bg-white/90 text-light-primary shadow-[0_8px_20px_-12px_rgba(15,23,42,0.55),inset_0_1px_0_rgba(255,255,255,0.9)] dark:bg-white/15 dark:text-white'
                : 'text-light-on-surface-variant hover:bg-white/50 hover:text-light-on-surface dark:text-dark-on-surface-variant dark:hover:bg-white/10 dark:hover:text-dark-on-surface'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
