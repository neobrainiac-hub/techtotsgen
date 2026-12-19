import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo, MaterialIcon, ThemeToggle } from '../../../components/ui';

const NAV_LINKS = [
  { href: '#overview', label: 'Overview' },
  { href: '#ecosystem', label: 'Ecosystem' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#support', label: 'Contact' },
];

interface LandingHeaderProps {
  isSignedIn: boolean;
  workspacePath: string;
}

export function LandingHeader({ isSignedIn, workspacePath }: LandingHeaderProps) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-300 ease-out ${
        scrolled
          ? 'border-b border-white/60 bg-white/70 shadow-[0_10px_40px_-24px_rgba(15,23,42,0.45)] backdrop-blur-2xl dark:border-white/10 dark:bg-[#0B0F17]/75'
          : 'border-b border-transparent bg-white/30 backdrop-blur-xl dark:bg-[#0B0F17]/35'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <BrandLogo to="/" size="md" />

        <nav
          aria-label="Landing navigation"
          className="hidden items-center gap-1 rounded-full border border-white/60 bg-white/50 p-1 backdrop-blur-xl dark:border-white/10 dark:bg-white/5 md:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="whitespace-nowrap rounded-full px-3.5 py-1.5 font-label text-label-md text-light-on-surface-variant transition-colors duration-state-change hover:bg-white/70 hover:text-light-on-surface dark:text-dark-on-surface-variant dark:hover:bg-white/10 dark:hover:text-dark-on-surface"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <ThemeToggle />
          {!isSignedIn && (
            <Link
              to="/auth/signin"
              className="hidden min-h-[38px] items-center whitespace-nowrap rounded-full px-3.5 py-1.5 font-label text-label-md text-light-on-surface-variant transition-colors hover:text-light-on-surface dark:text-dark-on-surface-variant dark:hover:text-dark-on-surface sm:inline-flex"
            >
              Sign in
            </Link>
          )}
          <Link
            to={isSignedIn ? workspacePath : '/auth/signup'}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-light-primary px-4 py-1.5 font-label text-label-md text-white shadow-[0_8px_24px_-10px_rgba(37,99,235,0.9)] transition-all hover:bg-light-primary-container active:scale-[0.98] dark:bg-dark-primary-container dark:text-white dark:hover:brightness-110"
          >
            <span>{isSignedIn ? 'Open workspace' : 'Get started'}</span>
            <MaterialIcon name="arrow_forward" size="sm" />
          </Link>
        </div>
      </div>
    </header>
  );
}
