import { Link } from 'react-router-dom';

interface BrandLogoProps {
  to?: string;
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

const LOGO_SIZES = {
  sm: 'w-7 h-7',
  md: 'w-7 h-7 sm:w-8 sm:h-8',
  lg: 'w-8 h-8 sm:w-9 sm:h-9',
};

export function BrandLogo({
  to = '/',
  size = 'md',
  showWordmark = true,
  className = '',
}: BrandLogoProps) {
  const content = (
    <span className={`inline-flex items-center gap-2 shrink-0 min-w-0 ${className}`}>
      <span
        className={`${LOGO_SIZES[size]} inline-flex items-center justify-center overflow-hidden rounded-lg border border-white/70 dark:border-white/25 bg-white shadow-[0_4px_14px_-6px_rgba(15,23,42,0.35)] shrink-0`}
      >
        <img
          src="/assets/aistudio/ChatGPT_Image_Dec_24__2026__09_24_57_PM_79878e55.webp"
          alt="TechTots official logo"
          className="h-full w-full object-contain p-[1px]"
        />
      </span>
      {showWordmark && (
        <span className="font-display font-bold text-[15px] sm:text-[16px] text-light-on-surface dark:text-dark-on-surface tracking-tight whitespace-nowrap">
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
      className="inline-flex items-center min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60 rounded-md"
    >
      {content}
    </Link>
  );
}
