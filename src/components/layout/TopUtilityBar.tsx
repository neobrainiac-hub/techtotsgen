import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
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
  primaryAction?: ReactNode;
}

const ACCOUNT_LINKS = [
  { label: 'Your profile', path: '/profile', icon: 'person' },
  { label: 'Saved', path: '/profile/saved', icon: 'bookmark' },
  { label: 'Achievements', path: '/profile/achievements', icon: 'workspace_premium' },
  { label: 'Settings', path: '/profile/settings', icon: 'settings' },
  { label: 'Help & support', path: '/profile/help', icon: 'help' },
];

/**
 * Global application bar: search, the page's create action, notifications and the
 * account menu. It carries no navigation toggle — the rail and the bottom bar are
 * the only navigation surfaces.
 */
export function TopUtilityBar({ title, primaryAction }: TopUtilityBarProps) {
  const [query, setQuery] = useState('');
  const [accountOpen, setAccountOpen] = useState(false);
  const navigate = useNavigate();
  const accountRef = useRef<HTMLDivElement | null>(null);
  const { user, profile, isConfigured, signOut } = useAuth();
  const { unreadNotifications } = useNotificationCenter();

  const displayName =
    profile?.displayName || profile?.username || user?.email || 'Guest Explorer';

  useEffect(() => {
    if (!accountOpen) return;

    const onPointerDown = (event: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAccountOpen(false);
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [accountOpen]);

  const handleSearch = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    setAccountOpen(false);
    navigate(trimmed ? `/explore/search?q=${encodeURIComponent(trimmed)}` : '/explore');
  };

  const handleSignOut = async () => {
    setAccountOpen(false);
    await signOut();
    navigate('/auth/signin', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 h-14 md:h-16 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface/90 dark:bg-dark-surface/90 backdrop-blur-md px-3 sm:px-gutter-md lg:px-gutter-lg flex items-center justify-between gap-2 sm:gap-gutter-md">
      {/* No min-w-0 here: the brand block must never shrink under its logo, so the
          search field is the only element that absorbs pressure. */}
      <div className="flex items-center gap-2 flex-1">
        <div className={title ? 'lg:hidden shrink-0' : 'shrink-0'}>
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
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search people, communities, lessons..."
          aria-label="Global search"
        />
      </form>

      <div className="flex items-center gap-1.5 sm:gap-gutter-sm shrink-0">
        {primaryAction && <div className="shrink-0 min-w-0">{primaryAction}</div>}

        <Button
          variant="icon"
          size="sm"
          onClick={() => navigate('/explore/search')}
          aria-label="Search"
          title="Search"
          className="md:hidden"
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

        <div className="hidden sm:inline-flex">
          <PWAInstallButton />
        </div>
        <div className="hidden sm:inline-flex">
          <ThemeToggle />
        </div>

        <div className="relative" ref={accountRef}>
          <button
            type="button"
            onClick={() => setAccountOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={accountOpen}
            aria-label={`Account menu for ${displayName}`}
            className="inline-flex items-center justify-center rounded-full shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60"
          >
            <Avatar src={profile?.avatarUrl} name={displayName} size="md" />
          </button>

          {accountOpen && (
            <div
              role="menu"
              aria-label="Account menu"
              className="absolute right-0 top-[calc(100%+8px)] z-50 w-64 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low shadow-lg overflow-hidden"
            >
              <div className="px-3 py-2.5 border-b border-light-outline-variant dark:border-dark-outline-variant">
                <p className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
                  {displayName}
                </p>
                <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {profile?.username
                    ? `@${profile.username}`
                    : isConfigured && !user
                      ? 'Not signed in'
                      : 'Preview mode'}
                </p>
              </div>

              <div className="py-1">
                {ACCOUNT_LINKS.map((link) => (
                  <Link
                    key={link.path}
                    to={link.path}
                    role="menuitem"
                    onClick={() => setAccountOpen(false)}
                    className="flex items-center gap-2.5 px-3 min-h-[40px] font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors"
                  >
                    <MaterialIcon
                      name={link.icon}
                      size="md"
                      className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    />
                    <span>{link.label}</span>
                  </Link>
                ))}
              </div>

              <div className="border-t border-light-outline-variant dark:border-dark-outline-variant py-1">
                {user ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-2.5 px-3 min-h-[40px] font-label text-label-md text-light-error dark:text-dark-error hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer"
                  >
                    <MaterialIcon name="logout" size="md" />
                    <span>Sign out</span>
                  </button>
                ) : (
                  <Link
                    to="/auth/signin"
                    role="menuitem"
                    onClick={() => setAccountOpen(false)}
                    className="flex items-center gap-2.5 px-3 min-h-[40px] font-label text-label-md text-light-primary dark:text-dark-primary hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors"
                  >
                    <MaterialIcon name="login" size="md" />
                    <span>Sign in</span>
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
