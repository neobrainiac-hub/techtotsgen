import type { ReactNode } from 'react';
import { Card } from './Card';
import { MaterialIcon } from './MaterialIcon';

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-gutter-md" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-24 rounded-2xl glass-card animate-pulse"
        />
      ))}
    </div>
  );
}

interface EmptyStateProps {
  icon: string;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <Card surface="low" className="flex flex-col items-center text-center gap-gutter-md py-section">
      <div className="w-12 h-12 rounded-2xl glass-control flex items-center justify-center text-light-primary dark:text-dark-primary">
        <MaterialIcon name={icon} size="xl" />
      </div>
      <div className="flex flex-col gap-1.5 max-w-md">
        <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          {title}
        </h3>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {description}
        </p>
      </div>
      {action}
    </Card>
  );
}

export function ErrorBanner({
  title = 'Something went wrong',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="p-gutter-md rounded-2xl backdrop-blur-xl bg-light-error-container/80 dark:bg-dark-error-container/70 text-light-on-error-container dark:text-dark-on-error-container border border-light-error/25 dark:border-dark-error/30 flex flex-wrap items-start justify-between gap-gutter-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
    >
      <div className="flex items-start gap-gutter-sm min-w-0 flex-1">
        <MaterialIcon name="error" size="md" className="mt-0.5 shrink-0" />
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="font-label text-label-lg">{title}</span>
          <span className="font-body text-body-sm break-words">{message}</span>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-3 py-1.5 min-h-[36px] rounded-xl border border-current/25 font-label text-label-md hover:opacity-80 shrink-0 cursor-pointer"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function SuccessBanner({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <div
      role="status"
      className="p-gutter-md rounded-2xl backdrop-blur-xl bg-light-success-container/80 dark:bg-dark-success-container/70 text-light-on-success-container dark:text-dark-on-success-container border border-light-success/25 dark:border-dark-success/30 flex items-start gap-gutter-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
    >
      <MaterialIcon name="check_circle" size="md" className="mt-0.5 shrink-0" />
      <div className="flex flex-col gap-0.5">
        <span className="font-label text-label-lg">{title}</span>
        <span className="font-body text-body-sm">{message}</span>
      </div>
    </div>
  );
}
