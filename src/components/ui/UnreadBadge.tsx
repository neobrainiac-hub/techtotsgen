interface UnreadBadgeProps {
  count: number;
  className?: string;
}

/** Compact unread counter for icon buttons and navigation items. */
export function UnreadBadge({ count, className = '' }: UnreadBadgeProps) {
  if (count <= 0) return null;

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error font-mono text-[10px] font-semibold leading-none tabular-nums ${className}`}
    >
      {count > 9 ? '9+' : count}
    </span>
  );
}
