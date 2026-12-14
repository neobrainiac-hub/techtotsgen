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
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const navigate = useNavigate();
  const { user, profile, isConfigured } = useAuth();

  const displayName =
    profile?.displayName || profile?.username || user?.email || 'Guest Explorer';

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `/discover?q=${encodeURIComponent(trimmed)}` : '/discover');
    setQuery('');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-xl">
      <div className="min-h-[3.75rem] md:min-h-[4rem] px-3 sm:px-gutter-md lg:px-gutter-lg flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          <Button
            variant="icon"
            size="sm"
            onClick={onOpenDrawer}
            aria-label="Open navigation menu"
            className="lg:hidden shrink-0"
          >
            <MaterialIcon name="menu" size="md" />
          </Button>
          <div className="lg:hidden shrink-0">
            <BrandLogo to="/home" size="sm" showWordmark={!title} />
          </div>
          {title && (
            <h1 className="hidden sm:block font-title text-[15px] md:text-title-lg text-light-on-surface dark:text-dark-on-surface truncate">
              {title}
            </h1>
          )}
        </div>

        <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-xl min-w-0">
          <Input
            type="search"
            icon="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search TechTotsGen"
            aria-label="Search TechTotsGen"
          />
        </form>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {primaryAction && <div className="hidden sm:block shrink-0">{primaryAction}</div>}
          {profile?.isMinor && (
            <Badge variant="success" className="hidden xl:inline-flex">
              <MaterialIcon name="verified_user" size="sm" />
              <span>Youth Safeguard</span>
            </Badge>
          )}
          <div className="relative">
            <Button
              variant="icon"
              size="sm"
              aria-label="Open notifications"
              title="Notifications"
              aria-expanded={notificationsOpen}
              onClick={() => setNotificationsOpen((open) => !open)}
              className="relative"
            >
              <MaterialIcon name="notifications" size="md" />
              <span className="absolute top-1 right-1.5 h-2 w-2 rounded-full bg-light-error dark:bg-dark-error ring-2 ring-light-surface dark:ring-dark-surface" aria-label="Unread notification indicator" />
            </Button>
            {notificationsOpen && (
              <div className="absolute right-0 top-full mt-2 w-64 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-4 shadow-xl">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">Notifications</h2>
                  <button type="button" onClick={() => setNotificationsOpen(false)} aria-label="Close notifications" className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <MaterialIcon name="close" size="sm" />
                  </button>
                </div>
                <p className="mt-2 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Your updates will appear here.
                </p>
              </div>
            )}
          </div>
          <ThemeToggle />
          {isConfigured && !user ? (
            <Link
              to="/auth/signin"
              aria-label="Sign in"
              title="Sign in"
              className="inline-flex items-center justify-center gap-1.5 w-9 h-9 sm:w-auto sm:min-h-[36px] sm:px-3 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-bright transition-colors whitespace-nowrap shrink-0"
            >
              <MaterialIcon name="login" size="sm" />
              <span className="hidden sm:inline">Sign in</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/profile')}
              aria-label={`Open profile for ${displayName}`}
              className="rounded-full shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary cursor-pointer"
            >
              <Avatar src={profile?.avatarUrl} name={displayName} size="md" />
            </button>
          )}
        </div>
      </div>

      <form onSubmit={handleSearch} className="md:hidden px-3 pb-3">
        <Input
          type="search"
          icon="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search TechTotsGen"
          aria-label="Search TechTotsGen"
        />
      </form>
    </header>
  );
}
