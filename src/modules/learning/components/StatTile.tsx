import { Link } from 'react-router-dom';
import { Card, MaterialIcon } from '../../../components/ui';

interface StatTileProps {
  icon: string;
  label: string;
  value: string;
  hint?: string;
  to?: string;
}

export function StatTile({ icon, label, value, hint, to }: StatTileProps) {
  const body = (
    <>
      <MaterialIcon
        name={icon}
        size="md"
        className="text-light-primary dark:text-dark-primary"
      />
      <span className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums leading-tight">
        {value}
      </span>
      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
        {label}
      </span>
      {hint && (
        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {hint}
        </span>
      )}
    </>
  );

  const className = 'flex flex-col items-start gap-0.5';

  if (to) {
    return (
      <Link to={to} className="block">
        <Card surface="low" padding="md" interactive className={className}>
          {body}
        </Card>
      </Link>
    );
  }

  return (
    <Card surface="low" padding="md" className={className}>
      {body}
    </Card>
  );
}
