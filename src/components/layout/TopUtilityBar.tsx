import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Avatar, Badge, BrandLogo, Button, Input, MaterialIcon, ThemeToggle } from '../ui';

interface TopUtilityBarProps {
  title?: string;
  onOpenDrawer: () => void;
  primaryAction?: ReactNode;
}

export function TopUtilityBar({ title, onOpenDrawer, primaryAction }: TopUtilityBarProps) {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { user, profile, isConfigured } = useAuth();

  const displayName =
    profile?.displayName || profile?.username || user?.email || 'Guest Explorer';

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `/discover?q=${encodeURIComponent(trimmed)}` : '/discover');
  };

  return (
    <header className="sticky top-0 z-30 h-14 md:h-16 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md lg:px-gutter-lg flex items-center justify-between gap-gutter-md">
      <div className="flex items-center gap-gutter-sm min-w-0">
        <Button
          variant="icon"
          size="sm"
          onClick={onOpenDrawer}
          aria-label="Open navigation menu"
          className="lg:hidden"
        >
          <MaterialIcon name="menu" size="md" />
        </Button>

        <div className="lg:hidden">
          <BrandLogo to="/home" size="sm" showWordmark={!title} />
        </div>

        {title && (
          <h1 className="font-title text-title-md md:text-title-lg text-light-on-surface dark:text-dark-on-surface truncate">
            {title}
          </h1>
        )}
      </div>

      <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-md">
        <Input
          type="search"
          icon="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search posts, communities, videos, or scripture..."
          aria-label="Global search"
        />
      </form>

      <div className="flex items-center gap-gutter-sm shrink-0">
        {primaryAction}
        <Button
          variant="icon"
          size="sm"
          onClick={() => navigate('/discover')}
          aria-label="Search ecosystem"
          className="md:hidden"
        >
          <MaterialIcon name="search" size="md" />
        </Button>
        {profile?.isMinor && (
          <Badge variant="success" className="hidden sm:inline-flex">
            <MaterialIcon name="verified_user" size="sm" />
            <span>Youth Safeguard</span>
          </Badge>
        )}
        <ThemeToggle />
        {isConfigured && !user ? (
          <Link
            to="/auth/signin"
            className="inline-flex items-center gap-1.5 px-gutter-sm py-1.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-bright transition-colors whitespace-nowrap"
          >
            <MaterialIcon name="login" size="sm" />
            <span>Sign in</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => navigate('/profile')}
            aria-label={`Open profile for ${displayName}`}
            className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary cursor-pointer"
          >
            <Avatar src={profile?.avatarUrl} name={displayName} size="md" />
          </button>
        )}
      </div>
    </header>
  );
}
