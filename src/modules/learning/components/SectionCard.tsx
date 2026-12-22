import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Card, MaterialIcon } from '../../../components/ui';

interface SectionCardProps {
  title: string;
  icon?: string;
  actionLabel?: string;
  actionTo?: string;
  className?: string;
  children: ReactNode;
}

export function SectionCard({
  title,
  icon,
  actionLabel,
  actionTo,
  className = '',
  children,
}: SectionCardProps) {
  return (
    <Card surface="low" padding="lg" className={`flex flex-col gap-gutter-md ${className}`}>
      <div className="flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm min-w-0">
          {icon && (
            <MaterialIcon
              name={icon}
              size="md"
              className="text-light-primary dark:text-dark-primary shrink-0"
            />
          )}
          <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
            {title}
          </h3>
        </div>
        {actionLabel && actionTo && (
          <Link
            to={actionTo}
            className="font-label text-label-md text-light-primary dark:text-dark-primary shrink-0 hover:underline"
          >
            {actionLabel}
          </Link>
        )}
      </div>
      {children}
    </Card>
  );
}
