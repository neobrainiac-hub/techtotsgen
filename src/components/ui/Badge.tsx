import type { ReactNode } from 'react';

type BadgeVariant = 'numeric' | 'success' | 'warning' | 'error' | 'neutral';

interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  numeric:
    'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container rounded-full min-w-[20px] h-5 px-1.5 tabular-nums',
  success:
    'bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container border border-light-success/20 dark:border-dark-success/25 rounded-md px-2 py-0.5',
  warning:
    'bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container border border-light-warning/20 dark:border-dark-warning/25 rounded-md px-2 py-0.5',
  error:
    'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error/20 dark:border-dark-error/25 rounded-md px-2 py-0.5',
  neutral:
    'bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant rounded-md px-2 py-0.5',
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
