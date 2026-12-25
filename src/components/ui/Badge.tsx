import type { ReactNode } from 'react';

type BadgeVariant = 'numeric' | 'success' | 'warning' | 'error' | 'neutral';

interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  numeric:
    'bg-gradient-to-br from-blue-600 to-indigo-600 dark:from-blue-500 dark:to-indigo-500 text-white rounded-full min-w-[20px] h-5 px-1.5 tabular-nums shadow-[0_4px_12px_-4px_rgba(37,99,235,0.65)]',
  success:
    'bg-light-success-container/80 dark:bg-dark-success-container/70 backdrop-blur-md text-light-on-success-container dark:text-dark-on-success-container border border-light-success/25 dark:border-dark-success/30 rounded-md px-2 py-0.5',
  warning:
    'bg-light-warning-container/80 dark:bg-dark-warning-container/70 backdrop-blur-md text-light-on-warning-container dark:text-dark-on-warning-container border border-light-warning/25 dark:border-dark-warning/30 rounded-md px-2 py-0.5',
  error:
    'bg-light-error-container/80 dark:bg-dark-error-container/70 backdrop-blur-md text-light-on-error-container dark:text-dark-on-error-container border border-light-error/25 dark:border-dark-error/30 rounded-md px-2 py-0.5',
  neutral:
    'glass-control text-light-on-surface-variant dark:text-dark-on-surface-variant rounded-md px-2 py-0.5',
};

export function Badge({ variant = 'neutral', children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center justify-center gap-1 font-label text-label-sm whitespace-nowrap shrink-0 ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
