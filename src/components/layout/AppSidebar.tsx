import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useNotificationCenter } from '../../contexts/NotificationCenterContext';
import { APP_NAV_ITEMS } from './navigationConfig';
import { Avatar, BrandLogo, Button, MaterialIcon, UnreadBadge } from '../ui';

interface AppSidebarProps {
  drawerOpen: boolean;
  onCloseDrawer: () => void;
}

function SidebarNavContent({ onNavigate }: { onNavigate?: () => void }) {
  const navigate = useNavigate();
  const { user, profile, isConfigured, signOut } = useAuth();
  const { unreadMessages } = useNotificationCenter();
  const [signingOut, setSigningOut] = useState(false);

  const primary = APP_NAV_ITEMS.filter((i) => i.group === 'primary');
  const explore = APP_NAV_ITEMS.filter((i) => i.group === 'explore');
  const account = APP_NAV_ITEMS.filter((i) => i.group === 'account');

  const displayName = profile?.displayName || profile?.username || user?.email || 'Guest Explorer';

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      onNavigate?.();
      navigate('/auth/signin', { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  const linkClasses = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2.5 px-2.5 min-h-[42px] lg:min-h-[36px] py-1.5 rounded-lg font-label text-label-lg whitespace-nowrap transition-all duration-state-change ease-state-change focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60 ${
      isActive
        ? 'bg-light-surface dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant shadow-xs font-semibold'
        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant border border-transparent hover:bg-light-surface/70 dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface'
    }`;

  return (
    <div className="flex flex-col justify-between min-h-full">
      <div className="flex flex-col gap-5 p-4">
        <div className="px-1.5 py-1 flex items-center justify-between gap-2">
          <BrandLogo to="/home" size="md" />
          {onNavigate && (
            <Button
              variant="icon"
              size="md"
              onClick={onNavigate}
              aria-label="Close navigation drawer"
              className="lg:hidden"
            >
              <MaterialIcon name="close" size="md" />
            </Button>
          )}
        </div>

        <nav aria-label="Primary navigation" className="flex flex-col gap-0.5">
          {primary.map((item) => (
            <NavLink key={item.id} to={item.path} onClick={onNavigate} className={linkClasses}>
              {({ isActive }) => (
                <>
                  <MaterialIcon
                    name={item.icon}
                    filled={isActive}
                    size="md"
                    className={
                      isActive
                        ? 'text-light-primary dark:text-dark-primary'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }
                  />
                  <span>{item.label}</span>
                  {item.id === 'messages' && (
                    <UnreadBadge count={unreadMessages} className="ml-auto" />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="flex flex-col gap-0.5 pt-4 border-t border-light-outline-variant dark:border-dark-outline-variant">
          <span className="px-2.5 pb-1.5 font-label text-[11px] font-semibold uppercase tracking-[0.06em] text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80">
            Ecosystem
          </span>
          {explore.map((item) => (
            <NavLink key={item.id} to={item.path} onClick={onNavigate} className={linkClasses}>
              {({ isActive }) => (
                <>
                  <MaterialIcon
                    name={item.icon}
                    filled={isActive}
                    size="md"
                    className={
                      isActive
                        ? 'text-light-primary dark:text-dark-primary'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }
                  />
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </div>

      <div className="p-4 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-0.5 safe-bottom-nav">
        {account.map((item) => (
          <NavLink key={item.id} to={item.path} onClick={onNavigate} className={linkClasses}>
            {({ isActive }) => (
              <>
                <MaterialIcon
                  name={item.icon}
                  filled={isActive}
                  size="md"
                  className={
                    isActive
                      ? 'text-light-primary dark:text-dark-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }
                />
                <span>{item.label}</span>
              </>
            )}
          </NavLink>
        ))}

        <div className="mt-2 pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 min-w-0">
            <Avatar src={profile?.avatarUrl} name={displayName} size="sm" />
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                {displayName}
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {profile?.username ? `@${profile.username}` : isConfigured && !user ? 'Guest session' : 'Preview mode'}
              </span>
            </div>
          </div>

          {user ? (
            <Button
              variant="icon"
              size="sm"
              onClick={handleSignOut}
              disabled={signingOut}
              aria-label="Sign out"
              title="Sign out"
            >
              <MaterialIcon name="logout" size="md" />
            </Button>
          ) : (
            <Button
              variant="icon"
              size="sm"
              onClick={() => {
                onNavigate?.();
                navigate('/auth/signin');
              }}
              aria-label="Sign in"
              title="Sign in"
            >
              <MaterialIcon name="login" size="md" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function AppSidebar({ drawerOpen, onCloseDrawer }: AppSidebarProps) {
  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen, onCloseDrawer]);

  return (
    <>
      {/* Desktop persistent 240px left sidebar */}
      <aside
        aria-label="Desktop navigation sidebar"
        className="hidden lg:flex w-60 shrink-0 flex-col border-r border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low h-dvh sticky top-0 overflow-y-auto self-start"
      >
        <SidebarNavContent />
      </aside>

      {/* Tablet & Mobile slide-over navigation drawer */}
      {drawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex bg-slate-950/50 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseDrawer();
          }}
        >
          <aside
            aria-label="Mobile and tablet navigation drawer"
            className="w-72 max-w-[85vw] h-dvh overflow-y-auto border-r border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low shadow-lg"
          >
            <SidebarNavContent onNavigate={onCloseDrawer} />
          </aside>
        </div>
      )}
    </>
  );
}
