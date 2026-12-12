import { Link } from 'react-router-dom';

interface BrandLogoProps {
  to?: string;
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

const LOGO_SIZES = {
  sm: 'w-7 h-7',
  md: 'w-8 h-8',
  lg: 'w-9 h-9',
};

export function BrandLogo({
  to = '/',
  size = 'md',
  showWordmark = true,
  className = '',
}: BrandLogoProps) {
  const content = (
    <span className={`inline-flex items-center gap-gutter-sm shrink-0 ${className}`}>
      <img
        src="/assets/aistudio/screen_8b224fba.jpeg"
        alt="TechTots official logo"
        className={`${LOGO_SIZES[size]} object-contain rounded-sm bg-light-surface-container-lowest p-0.5 shrink-0`}
      />
      {showWordmark && (
        <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tracking-tight whitespace-nowrap">
          TechTotsGen
        </span>
      )}
    </span>
  );

  if (!to) {
    return content;
  }

  return (
    <Link
      to={to}
      className="inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary rounded"
    >
      {content}
    </Link>
  );
}
