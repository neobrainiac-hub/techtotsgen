import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useNotificationCenter } from '../../contexts/NotificationCenterContext';
import {
  Avatar,
  Badge,
  BrandLogo,
  Button,
  Input,
  MaterialIcon,
  PWAInstallButton,
  ThemeToggle,
  UnreadBadge,
} from '../ui';

interface TopUtilityBarProps {
  title?: string;
  onOpenDrawer: () => void;
  primaryAction?: ReactNode;
}

export function TopUtilityBar({ title, onOpenDrawer, primaryAction }: TopUtilityBarProps) {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { user, profile, isConfigured } = useAuth();
  const { unreadNotifications } = useNotificationCenter();

  const displayName =
    profile?.displayName || profile?.username || user?.email || 'Guest Explorer';

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `/discover?q=${encodeURIComponent(trimmed)}` : '/discover');
  };

  return (
    <header className="sticky top-0 z-30 h-14 md:h-16 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface/90 dark:bg-dark-surface/90 backdrop-blur-md px-3 sm:px-gutter-md lg:px-gutter-xl flex items-center justify-between gap-2 sm:gap-gutter-md">
      <div className="flex items-center gap-2 sm:gap-gutter-sm min-w-0 flex-1">
        <Button
          variant="icon"
          size="sm"
          onClick={onOpenDrawer}
          aria-label="Open navigation menu"
          className="lg:hidden shrink-0"
        >
          <MaterialIcon name="menu" size="md" />
        </Button>

        <div className={`lg:hidden shrink-0 ${title ? 'hidden sm:block' : ''}`}>
          <BrandLogo to="/home" size="sm" showWordmark={!title} />
        </div>

        {title && (
          <h1 className="font-title text-[15px] sm:text-title-md md:text-title-lg text-light-on-surface dark:text-dark-on-surface truncate min-w-0">
            {title}
          </h1>
        )}
      </div>

      <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-md min-w-0">
        <Input
          type="search"
          icon="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search posts, communities, videos, or scripture..."
          aria-label="Global search"
        />
      </form>

      <div className="flex items-center gap-1.5 sm:gap-gutter-sm shrink-0">
        {primaryAction && <div className="shrink-0 min-w-0">{primaryAction}</div>}
        <Button
          variant="icon"
          size="sm"
          onClick={() => navigate('/discover')}
          aria-label="Search ecosystem"
          className="hidden sm:inline-flex md:hidden"
        >
          <MaterialIcon name="search" size="md" />
        </Button>
        {profile?.isMinor && (
          <Badge variant="success" className="hidden xl:inline-flex">
            <MaterialIcon name="verified_user" size="sm" />
            <span>Youth Safeguard</span>
          </Badge>
        )}
        <Button
          variant="icon"
          size="sm"
          onClick={() => navigate('/notifications')}
          aria-label={
            unreadNotifications > 0
              ? `Notifications, ${unreadNotifications} unread`
              : 'Notifications'
          }
          title="Notifications"
          className="relative"
        >
          <MaterialIcon name="notifications" size="md" />
          <UnreadBadge
            count={unreadNotifications}
            className="absolute -top-0.5 -right-0.5 pointer-events-none"
          />
        </Button>
        <PWAInstallButton />
        <ThemeToggle />
        {isConfigured && !user ? (
          <Link
            to="/auth/signin"
            aria-label="Sign in"
            title="Sign in"
            className="inline-flex items-center justify-center gap-1.5 w-9 h-9 sm:w-auto sm:min-h-[36px] sm:px-3 sm:py-1.5 rounded-lg bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors whitespace-nowrap shrink-0 shadow-xs"
          >
            <MaterialIcon name="login" size="sm" />
            <span className="hidden sm:inline">Sign in</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => navigate('/profile')}
            aria-label={`Open profile for ${displayName}`}
            className="rounded-full shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60 cursor-pointer"
          >
            <Avatar src={profile?.avatarUrl} name={displayName} size="md" />
          </button>
        )}
      </div>
    </header>
  );
}
