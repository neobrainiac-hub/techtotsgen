import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingSkeleton,
  MaterialIcon,
  SuccessBanner,
  Tabs,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { useTheme } from '../../../contexts/ThemeContext';
import {
  deleteAccountPasskey,
  formatAuthError,
  isPasskeySupported,
  listAccountPasskeys,
  registerPasskey,
  resetPasswordSchema,
  updateAccountPassword,
} from '../../../services/authService';
import type { PasskeyListItem } from '@supabase/supabase-js';
import {
  fetchBlockedAccounts,
  unblockAccount,
  updateUserPreferences,
} from '../../../services/profileService';
import type {
  BlockedAccountEntry,
  NotificationSettings,
  ThemeMode,
  UserPreferences,
} from '../../../types/domain';

type SettingsTab = 'general' | 'privacy' | 'security' | 'notifications';

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}

function ToggleRow({ label, description, checked, disabled = false, onChange }: ToggleRowProps) {
  return (
    <label
      className={`min-h-[48px] flex items-start justify-between gap-gutter-md py-gutter-sm ${
        disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      <div className="min-w-0 flex-1 flex flex-col gap-0.5">
        <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
          {label}
        </span>
        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {description}
        </span>
      </div>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-4 w-4 shrink-0 rounded accent-light-primary dark:accent-dark-primary cursor-pointer"
      />
    </label>
  );
}

export function SettingsPage() {
  const { user, profile, preferences, isConfigured, refreshProfile } = useAuth();
  const { theme, setTheme } = useTheme();

  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [themeSelection, setThemeSelection] = useState<'dark' | 'light' | 'system'>(theme);
  const [readerFontSize, setReaderFontSize] = useState<'sm' | 'md' | 'lg'>(
    preferences?.readerFontSize ?? 'md',
  );
  const [reducedMotion, setReducedMotion] = useState<boolean>(
    preferences?.reducedMotion ?? false,
  );
  const [alwaysShowCaptions, setAlwaysShowCaptions] = useState<boolean>(
    preferences?.alwaysShowCaptions ?? true,
  );

  // Privacy state
  const [dmPermission, setDmPermission] = useState<UserPreferences['dmPermission']>(
    preferences?.dmPermission ?? 'followers',
  );
  const [discoverableProfile, setDiscoverableProfile] = useState<boolean>(
    preferences?.discoverableProfile ?? true,
  );
  const [showOnlineStatus, setShowOnlineStatus] = useState<boolean>(
    preferences?.showOnlineStatus ?? true,
  );
  const [blockedAccounts, setBlockedAccounts] = useState<BlockedAccountEntry[]>([]);
  const [loadingBlocks, setLoadingBlocks] = useState(false);

  // Notifications state
  const [notifications, setNotifications] = useState<NotificationSettings>({
    replies: preferences?.notificationSettings.replies ?? true,
    mentions: preferences?.notificationSettings.mentions ?? true,
    events: preferences?.notificationSettings.events ?? true,
    live: preferences?.notificationSettings.live ?? true,
    digest: preferences?.notificationSettings.digest ?? false,
  });

  // Security password form
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [savingPassword, setSavingPassword] = useState(false);

  // Security passkeys
  const [passkeys, setPasskeys] = useState<PasskeyListItem[]>([]);
  const [loadingPasskeys, setLoadingPasskeys] = useState(false);
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [passkeyStatus, setPasskeyStatus] = useState('');
  const [passkeyError, setPasskeyError] = useState('');

  const [savingPrefs, setSavingPrefs] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!preferences) return;
    setReaderFontSize(preferences.readerFontSize);
    setReducedMotion(preferences.reducedMotion);
    setAlwaysShowCaptions(preferences.alwaysShowCaptions ?? true);
    setDmPermission(
      profile?.isMinor && preferences.dmPermission === 'everyone'
        ? 'followers'
        : preferences.dmPermission,
    );
    setDiscoverableProfile(preferences.discoverableProfile);
    setShowOnlineStatus(preferences.showOnlineStatus ?? true);
    setNotifications({
      replies: preferences.notificationSettings.replies,
      mentions: preferences.notificationSettings.mentions,
      events: preferences.notificationSettings.events,
      live: preferences.notificationSettings.live,
      digest: preferences.notificationSettings.digest ?? false,
    });
  }, [preferences, profile?.isMinor]);

  const loadBlocked = useCallback(async () => {
    setLoadingBlocks(true);
    setErrorMessage('');
    try {
      const list = await fetchBlockedAccounts(user?.id);
      setBlockedAccounts(list);
    } catch (err) {
      setErrorMessage(formatAuthError(err));
    } finally {
      setLoadingBlocks(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (activeTab === 'privacy') {
      void loadBlocked();
    }
  }, [activeTab, loadBlocked]);

  const persistPreferences = async (
    patch: Partial<UserPreferences>,
    confirmationText: string,
    onRollback?: () => void,
  ) => {
    setSavingPrefs(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      if (user?.id) {
        await updateUserPreferences(user.id, patch);
        await refreshProfile();
      }
      setStatusMessage(confirmationText);
    } catch (err) {
      onRollback?.();
      setErrorMessage(formatAuthError(err));
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleSelectTheme = async (choice: 'dark' | 'light' | 'system') => {
    const prevSelection = themeSelection;
    const prevTheme = theme;
    setThemeSelection(choice);
    const resolved: ThemeMode =
      choice === 'system'
        ? typeof window !== 'undefined' &&
          window.matchMedia('(prefers-color-scheme: light)').matches
          ? 'light'
          : 'dark'
        : choice;
    setTheme(resolved);
    await persistPreferences(
      { theme: resolved },
      `Appearance updated to ${choice === 'system' ? `System (${resolved})` : `${choice} mode`}.`,
      () => {
        setThemeSelection(prevSelection);
        setTheme(prevTheme);
      },
    );
  };

  const handleUnblock = async (blockedId: string) => {
    setErrorMessage('');
    setStatusMessage('');
    try {
      const updated = await unblockAccount(user?.id, blockedId);
      setBlockedAccounts(updated);
      setStatusMessage('Account unblocked.');
    } catch (err) {
      setErrorMessage(formatAuthError(err));
    }
  };

  const handleUpdatePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordErrors({});
    setErrorMessage('');
    setStatusMessage('');

    const parsed = resetPasswordSchema.safeParse({
      password: newPassword,
      confirmPassword,
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'password');
        errs[key] = issue.message;
      }
      setPasswordErrors(errs);
      return;
    }

    if (!isConfigured || !user?.id) {
      setStatusMessage('Password validation passed (live password updates require an authenticated Supabase session).');
      setNewPassword('');
      setConfirmPassword('');
      return;
    }

    setSavingPassword(true);
    try {
      await updateAccountPassword(parsed.data.password);
      setNewPassword('');
      setConfirmPassword('');
      setStatusMessage('Your account password has been updated.');
    } catch (err) {
      setErrorMessage(formatAuthError(err));
    } finally {
      setSavingPassword(false);
    }
  };

  const loadPasskeys = useCallback(async () => {
    if (!isConfigured || !user?.id) {
      setPasskeys([]);
      return;
    }
    setLoadingPasskeys(true);
    setPasskeyError('');
    try {
      setPasskeys(await listAccountPasskeys());
    } catch (err) {
      setPasskeyError(formatAuthError(err));
    } finally {
      setLoadingPasskeys(false);
    }
  }, [isConfigured, user?.id]);

  useEffect(() => {
    if (activeTab === 'security') {
      void loadPasskeys();
    }
  }, [activeTab, loadPasskeys]);

  const handleAddPasskey = async () => {
    setPasskeyError('');
    setPasskeyStatus('');
    if (!isConfigured || !user?.id) {
      setPasskeyStatus('Passkey enrollment requires an authenticated Supabase session.');
      return;
    }
    if (!isPasskeySupported()) {
      setPasskeyError('This browser does not support passkeys.');
      return;
    }
    setPasskeyBusy(true);
    try {
      await registerPasskey();
      setPasskeyStatus('Passkey added. You can now use it to sign in.');
      await loadPasskeys();
    } catch (err) {
      setPasskeyError(formatAuthError(err));
    } finally {
      setPasskeyBusy(false);
    }
  };

  const handleDeletePasskey = async (passkeyId: string) => {
    setPasskeyError('');
    setPasskeyStatus('');
    setPasskeyBusy(true);
    try {
      await deleteAccountPasskey(passkeyId);
      setPasskeyStatus('Passkey removed.');
      await loadPasskeys();
    } catch (err) {
      setPasskeyError(formatAuthError(err));
    } finally {
      setPasskeyBusy(false);
    }
  };

  return (
    <AppShell
      title="Settings"
      primaryAction={
        <Link to="/profile">
          <Button variant="secondary" size="sm">
            <MaterialIcon name="account_circle" size="sm" />
            <span className="hidden sm:inline">Back to Profile</span>
            <span className="sm:hidden">Profile</span>
          </Button>
        </Link>
      }
      rightRail={
        <Card surface="low" className="flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-xs">
            <MaterialIcon
              name="shield"
              size="md"
              className="text-light-primary dark:text-dark-primary"
            />
            <h2 className="font-title text-title-sm">Youth Safeguard & Controls</h2>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Every preference here syncs directly with your TechTotsGen account and honors age-appropriate messaging guardrails.
          </p>
          <div className="pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
            <Link
              to="/support"
              className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline flex items-center justify-between"
            >
              <span>Need help or want to report content?</span>
              <MaterialIcon name="chevron_right" size="sm" />
            </Link>
          </div>
        </Card>
      }
    >
      <div className="flex flex-col gap-gutter-lg">
        <div>
          <h1 className="font-headline text-headline-lg">Settings & Preferences</h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
            Customize appearance, accessibility, privacy boundaries, security, and alerts.
          </p>
        </div>

        {errorMessage && <ErrorBanner message={errorMessage} />}
        {statusMessage && <SuccessBanner title="Saved" message={statusMessage} />}

        <Tabs
          items={[
            { id: 'general', label: 'General & Theme', icon: 'palette' },
            { id: 'privacy', label: 'Privacy', icon: 'lock' },
            { id: 'security', label: 'Security', icon: 'security' },
            { id: 'notifications', label: 'Notifications', icon: 'notifications' },
          ]}
          activeId={activeTab}
          onChange={(id) => {
            setStatusMessage('');
            setErrorMessage('');
            setActiveTab(id as SettingsTab);
          }}
        />

        {/* Tab 1: General & Theme */}
        {activeTab === 'general' && (
          <div className="flex flex-col gap-gutter-md">
            <Card surface="low" className="flex flex-col gap-gutter-md">
              <div>
                <h2 className="font-title text-title-md">Appearance</h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Light mode is the crisp default theme. Switch anytime to restrained dark studio mode or sync with your device.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                {(
                  [
                    {
                      id: 'light',
                      title: 'Light Mode',
                      subtitle: 'Clean daylight #F8FAFC default',
                      icon: 'light_mode',
                    },
                    {
                      id: 'dark',
                      title: 'Dark Mode',
                      subtitle: 'Restrained charcoal #0B0F17',
                      icon: 'dark_mode',
                    },
                    {
                      id: 'system',
                      title: 'System Sync',
                      subtitle: 'Match operating system theme',
                      icon: 'contrast',
                    },
                  ] as const
                ).map((option) => {
                  const selected = themeSelection === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => void handleSelectTheme(option.id)}
                      className={`p-gutter-md rounded-xl border text-left flex flex-col gap-gutter-xs cursor-pointer transition-colors ${
                        selected
                          ? 'border-light-primary dark:border-dark-primary bg-light-primary-container/50 dark:bg-dark-secondary-container/60 shadow-xs'
                          : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container hover:border-light-primary/60 dark:hover:border-dark-primary/60'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <MaterialIcon
                          name={option.icon}
                          size="lg"
                          className={
                            selected
                              ? 'text-light-primary dark:text-dark-primary'
                              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                          }
                        />
                        {selected && <Badge variant="success">Active</Badge>}
                      </div>
                      <span className="font-title text-title-sm mt-1">{option.title}</span>
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {option.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </Card>

            <Card surface="low" className="flex flex-col gap-gutter-sm">
              <h2 className="font-title text-title-md">Accessibility & Reader Controls</h2>
              <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                <ToggleRow
                  label="Always show video & live captions"
                  description="Display synchronized transcripts and captions by default across Watch and Live classes."
                  checked={alwaysShowCaptions}
                  onChange={(next) => {
                    const prev = alwaysShowCaptions;
                    setAlwaysShowCaptions(next);
                    void persistPreferences(
                      { alwaysShowCaptions: next },
                      'Caption preference updated.',
                      () => setAlwaysShowCaptions(prev),
                    );
                  }}
                />
                <ToggleRow
                  label="Reduce interface motion"
                  description="Minimize transitions and animated cues throughout TechTotsGen."
                  checked={reducedMotion}
                  onChange={(next) => {
                    const prev = reducedMotion;
                    setReducedMotion(next);
                    void persistPreferences(
                      { reducedMotion: next },
                      'Motion preference updated.',
                      () => setReducedMotion(prev),
                    );
                  }}
                />
              </div>

              <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
                <div>
                  <span className="font-title text-title-sm block">Bible Reader default font size</span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Controls scripture passage scale in Bible Reader.
                  </span>
                </div>
                <div className="flex items-center gap-gutter-xs">
                  {(['sm', 'md', 'lg'] as const).map((sz) => (
                    <Button
                      key={sz}
                      variant={readerFontSize === sz ? 'primary' : 'secondary'}
                      size="sm"
                      disabled={savingPrefs}
                      onClick={() => {
                        const prev = readerFontSize;
                        setReaderFontSize(sz);
                        void persistPreferences(
                          { readerFontSize: sz },
                          `Reader font size set to ${sz.toUpperCase()}.`,
                          () => setReaderFontSize(prev),
                        );
                      }}
                    >
                      {sz.toUpperCase()}
                    </Button>
                  ))}
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* Tab 2: Privacy */}
        {activeTab === 'privacy' && (
          <div className="flex flex-col gap-gutter-md">
            {profile?.isMinor && (
              <Card surface="base" className="flex items-start gap-gutter-sm border-light-warning dark:border-dark-warning">
                <MaterialIcon
                  name="verified_user"
                  size="lg"
                  className="text-light-warning dark:text-dark-warning shrink-0"
                />
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-title-sm">Youth Safeguard Active</span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Because this account is protected under Youth Safeguard, direct messages from strangers ("Everyone") are locked off.
                  </span>
                </div>
              </Card>
            )}

            <Card surface="low" className="flex flex-col gap-gutter-md">
              <div>
                <h2 className="font-title text-title-md">Direct Messaging & Visibility</h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Control who can start a direct conversation or find your profile in Discover.
                </p>
              </div>

              <label className="flex flex-col gap-gutter-xs max-w-md">
                <span className="font-label text-label-md">Who can send you direct messages?</span>
                <select
                  value={dmPermission}
                  onChange={(e) => {
                    const prev = dmPermission;
                    const next = e.target.value as UserPreferences['dmPermission'];
                    setDmPermission(next);
                    void persistPreferences(
                      { dmPermission: next },
                      'Direct messaging permission saved.',
                      () => setDmPermission(prev),
                    );
                  }}
                  className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-xs text-base md:text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
                >
                  {!profile?.isMinor && <option value="everyone">Everyone on TechTotsGen</option>}
                  <option value="followers">People you follow & verified mentors</option>
                  <option value="none">Nobody (pause incoming DMs)</option>
                </select>
              </label>

              <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                <ToggleRow
                  label="Discoverable profile"
                  description={
                    profile?.isMinor
                      ? 'Locked off by Youth Safeguard Mode for accounts under 18.'
                      : 'Allow learners and educators to find your public profile in Discover search.'
                  }
                  checked={profile?.isMinor ? false : discoverableProfile}
                  disabled={savingPrefs || Boolean(profile?.isMinor)}
                  onChange={(next) => {
                    if (profile?.isMinor) return;
                    const prev = discoverableProfile;
                    setDiscoverableProfile(next);
                    void persistPreferences(
                      { discoverableProfile: next },
                      'Profile discoverability updated.',
                      () => setDiscoverableProfile(prev),
                    );
                  }}
                />
                <ToggleRow
                  label="Show online activity indicator"
                  description="Display when you are active in live classrooms, lobbies, or community chat."
                  checked={showOnlineStatus}
                  onChange={(next) => {
                    const prev = showOnlineStatus;
                    setShowOnlineStatus(next);
                    void persistPreferences(
                      { showOnlineStatus: next },
                      'Online status visibility updated.',
                      () => setShowOnlineStatus(prev),
                    );
                  }}
                />
              </div>
            </Card>

            <Card surface="low" className="flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-sm">
                <div>
                  <h2 className="font-title text-title-md">Blocked Accounts</h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Blocked users cannot message you or interact with your posts.
                  </p>
                </div>
                <Badge variant="neutral">{blockedAccounts.length}</Badge>
              </div>

              {loadingBlocks ? (
                <LoadingSkeleton rows={1} />
              ) : blockedAccounts.length === 0 ? (
                <EmptyState
                  icon="check_circle"
                  title="No blocked accounts"
                  description="You have not blocked any accounts. You can block someone anytime from their profile."
                />
              ) : (
                <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {blockedAccounts.map((entry) => (
                    <div
                      key={entry.blockedId}
                      className="py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm sm:gap-gutter-md"
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-title-sm">{entry.displayName}</span>
                        <span className="font-mono text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          @{entry.username}
                        </span>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleUnblock(entry.blockedId)}
                      >
                        Unblock
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {/* Tab 3: Security */}
        {activeTab === 'security' && (
          <div className="flex flex-col gap-gutter-md">
            <Card surface="low" className="flex flex-col gap-gutter-md max-w-2xl">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="min-w-0">
                  <h2 className="font-title text-title-md">Account Protection</h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-words">
                    Signed in as {user?.email ?? 'Preview member'}.
                  </p>
                </div>
                <Badge variant="success">
                  {user?.email_confirmed_at ? 'Verified email' : 'Session active'}
                </Badge>
              </div>

              <form onSubmit={handleUpdatePassword} className="flex flex-col gap-gutter-md pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                <h3 className="font-title text-title-sm">Change Password</h3>
                <Input
                  type="password"
                  label="New password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  error={passwordErrors.password}
                  hint="Minimum 8 characters."
                  required
                />
                <Input
                  type="password"
                  label="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  error={passwordErrors.confirmPassword}
                  required
                />
                <div>
                  <Button type="submit" variant="primary" disabled={savingPassword}>
                    <MaterialIcon name="lock_reset" size="sm" />
                    <span>{savingPassword ? 'Updating...' : 'Update password'}</span>
                  </Button>
                </div>
              </form>
            </Card>

            <Card surface="low" className="flex flex-col gap-gutter-md max-w-2xl">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="min-w-0">
                  <h2 className="font-title text-title-md">Passkeys</h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Sign in with Face ID, Touch ID, Windows Hello, or a security key instead of a
                    password.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={passkeyBusy || loadingPasskeys}
                  onClick={() => void handleAddPasskey()}
                >
                  <MaterialIcon name="add" size="sm" />
                  <span>{passkeyBusy ? 'Working...' : 'Add passkey'}</span>
                </Button>
              </div>

              {passkeyError && <ErrorBanner message={passkeyError} />}
              {passkeyStatus && <SuccessBanner title="Passkeys" message={passkeyStatus} />}

              {loadingPasskeys ? (
                <LoadingSkeleton rows={2} />
              ) : passkeys.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No passkeys yet. Add one to sign in without typing a password.
                </p>
              ) : (
                <ul className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {passkeys.map((passkey) => (
                    <li
                      key={passkey.id}
                      className="flex items-center justify-between gap-gutter-sm py-gutter-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                          {passkey.friendly_name || 'Passkey'}
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Added {new Date(passkey.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={passkeyBusy}
                        onClick={() => void handleDeletePasskey(passkey.id)}
                      >
                        Remove
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        )}

        {/* Tab 4: Notifications */}
        {activeTab === 'notifications' && (
          <Card surface="low" className="flex flex-col gap-gutter-md">
            <div>
              <h2 className="font-title text-title-md">Notification Alerts</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Choose which platform updates appear in your alerts and summaries.
              </p>
            </div>

            <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              {(
                [
                  {
                    key: 'replies',
                    label: 'Replies & post comments',
                    description: 'Notify when someone replies to your posts, comments, or discussions.',
                  },
                  {
                    key: 'mentions',
                    label: 'Mentions & project invites',
                    description: 'Notify when you are tagged or invited into a team workspace.',
                  },
                  {
                    key: 'events',
                    label: 'Events & registrations',
                    description: 'Reminders for workshops, hackathons, and waitlist updates.',
                  },
                  {
                    key: 'live',
                    label: 'Live classrooms',
                    description: 'Alerts when a mentored Live session you saved goes live.',
                  },
                  {
                    key: 'digest',
                    label: 'Weekly learning digest',
                    description: 'A weekly roundup of study plans, community highlights, and Arcade milestones.',
                  },
                ] as const
              ).map((item) => (
                <ToggleRow
                  key={item.key}
                  label={item.label}
                  description={item.description}
                  checked={Boolean(notifications[item.key])}
                  disabled={savingPrefs}
                  onChange={(next) => {
                    const prev = notifications;
                    const updated: NotificationSettings = {
                      ...notifications,
                      [item.key]: next,
                    };
                    setNotifications(updated);
                    void persistPreferences(
                      { notificationSettings: updated },
                      'Notification settings saved.',
                      () => setNotifications(prev),
                    );
                  }}
                />
              ))}
            </div>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
