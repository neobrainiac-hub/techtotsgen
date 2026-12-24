import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Avatar,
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
  Textarea,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import {
  PRESET_AVATARS,
  checkUsernameAvailability,
  uploadProfileAvatar,
} from '../../../services/onboardingService';
import {
  blockAccount,
  editProfileSchema,
  fetchProfileBundle,
  toggleFollowUser,
  unblockAccount,
  updateOwnProfile,
} from '../../../services/profileService';
import type { ProfileBundle } from '../../../types/domain';

type ProfileTab = 'activity' | 'saved' | 'badges' | 'network' | 'edit';

const ROLE_LABELS: Record<string, string> = {
  learner: 'Learner',
  creator: 'Creator',
  mentor: 'Mentor',
};

function formatDateShort(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function ProfilePage({ initialTab = 'activity' }: { initialTab?: ProfileTab } = {}) {
  const { username } = useParams<{ username?: string }>();
  const { user, profile, isConfigured, refreshProfile } = useAuth();

  const [bundle, setBundle] = useState<ProfileBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [activeTab, setActiveTab] = useState<ProfileTab>(initialTab);

  const [followBusy, setFollowBusy] = useState(false);
  const [blockBusy, setBlockBusy] = useState(false);

  // Edit profile state
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editAvatarUrl, setEditAvatarUrl] = useState<string | null>(null);
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [editFieldErrors, setEditFieldErrors] = useState<Record<string, string>>({});
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const loadBundle = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const result = await fetchProfileBundle(username, user?.id, profile);
      setBundle(result);
      if (result) {
        setEditDisplayName(result.profile.displayName || '');
        setEditUsername(result.profile.username || '');
        setEditBio(result.profile.bio || '');
        setEditAvatarUrl(result.profile.avatarUrl);
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [username, user?.id, profile]);

  useEffect(() => {
    void loadBundle();
  }, [loadBundle]);

  const isOwnProfile = useMemo(() => {
    if (!bundle) return false;
    if (!username) return true;
    if (user?.id && bundle.profile.id === user.id) return true;
    if (profile?.username && bundle.profile.username.toLowerCase() === profile.username.toLowerCase()) {
      return true;
    }
    return false;
  }, [bundle, username, user?.id, profile?.username]);

  // Reset edit tab if navigating to someone else's profile
  useEffect(() => {
    if (!isOwnProfile && activeTab === 'edit') {
      setActiveTab('activity');
    }
  }, [isOwnProfile, activeTab]);

  // Live username availability check while editing
  useEffect(() => {
    if (activeTab !== 'edit' || !bundle) return;
    const cleaned = editUsername.trim();
    if (!cleaned || cleaned.toLowerCase() === (bundle.profile.username || '').toLowerCase()) {
      setUsernameStatus('idle');
      return;
    }
    let active = true;
    setUsernameStatus('checking');
    const timer = globalThis.setTimeout(async () => {
      const check = await checkUsernameAvailability(cleaned, user?.id);
      if (!active) return;
      setUsernameStatus(check.available ? 'available' : 'taken');
    }, 350);
    return () => {
      active = false;
      globalThis.clearTimeout(timer);
    };
  }, [activeTab, editUsername, bundle, user?.id]);

  const handleToggleFollow = async () => {
    if (!bundle) return;
    setFollowBusy(true);
    setErrorMsg('');
    try {
      const nextFollowing = await toggleFollowUser(
        user?.id ?? 'preview-self',
        bundle.profile.id,
        bundle.viewerIsFollowing,
      );
      setBundle((prev) =>
        prev
          ? {
              ...prev,
              viewerIsFollowing: nextFollowing,
              followersCount: Math.max(0, prev.followersCount + (nextFollowing ? 1 : -1)),
            }
          : prev,
      );
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setFollowBusy(false);
    }
  };

  const handleToggleBlock = async () => {
    if (!bundle) return;
    setBlockBusy(true);
    setErrorMsg('');
    setActionMsg('');
    try {
      if (bundle.viewerHasBlocked) {
        await unblockAccount(user?.id, bundle.profile.id);
        setBundle((prev) => (prev ? { ...prev, viewerHasBlocked: false } : prev));
        setActionMsg(`Unblocked @${bundle.profile.username}.`);
      } else {
        await blockAccount(user?.id, bundle.profile.id);
        setBundle((prev) =>
          prev
            ? {
                ...prev,
                viewerHasBlocked: true,
                viewerIsFollowing: false,
              }
            : prev,
        );
        setActionMsg(`Blocked @${bundle.profile.username}. You can manage blocked users in Settings.`);
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBlockBusy(false);
    }
  };

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setActionMsg('');

    if (!isConfigured || !user?.id) {
      setErrorMsg('Connect Supabase authentication to upload custom profile photos. You can pick a Studio preset below.');
      return;
    }

    setUploadingAvatar(true);
    try {
      const url = await uploadProfileAvatar(user.id, file);
      setEditAvatarUrl(url);
      setActionMsg('Profile photo uploaded. Save your profile to publish it.');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setEditFieldErrors({});
    setErrorMsg('');
    setActionMsg('');

    const validation = editProfileSchema.safeParse({
      displayName: editDisplayName,
      username: editUsername,
      bio: editBio,
    });

    if (!validation.success) {
      const nextErrs: Record<string, string> = {};
      for (const issue of validation.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        nextErrs[key] = issue.message;
      }
      setEditFieldErrors(nextErrs);
      return;
    }

    if (usernameStatus === 'taken') {
      setEditFieldErrors({ username: 'That username is already claimed by another builder.' });
      return;
    }

    if (!isConfigured || !user?.id) {
      setBundle((prev) =>
        prev
          ? {
              ...prev,
              profile: {
                ...prev.profile,
                displayName: validation.data.displayName,
                username: validation.data.username,
                bio: validation.data.bio,
                avatarUrl: editAvatarUrl,
              },
            }
          : prev,
      );
      setActionMsg('Profile preview updated locally.');
      setActiveTab('activity');
      return;
    }

    setSavingProfile(true);
    try {
      await updateOwnProfile(user.id, {
        displayName: validation.data.displayName,
        username: validation.data.username,
        bio: validation.data.bio,
        avatarUrl: editAvatarUrl,
      });
      await refreshProfile();
      await loadBundle();
      setActionMsg('Profile changes saved.');
      setActiveTab('activity');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const tabItems = useMemo(() => {
    const base = [
      {
        id: 'activity',
        label: 'Activity',
        icon: 'article',
        count: bundle?.postsCount ?? bundle?.posts.length ?? 0,
      },
      { id: 'saved', label: 'Saved', icon: 'bookmark', count: isOwnProfile ? bundle?.savedItems.length ?? 0 : undefined },
      { id: 'badges', label: 'Badges', icon: 'workspace_premium', count: bundle?.achievements.length ?? 0 },
      { id: 'network', label: 'Network', icon: 'group', count: bundle?.network.length ?? 0 },
    ];
    if (isOwnProfile) {
      base.push({ id: 'edit', label: 'Edit profile', icon: 'edit', count: undefined });
    }
    return base;
  }, [bundle, isOwnProfile]);

  return (
    <AppShell
      title={bundle ? `@${bundle.profile.username || 'profile'}` : 'Profile'}
      primaryAction={
        isOwnProfile ? (
          <Button
            type="button"
            variant="icon"
            size="sm"
            onClick={() => setActiveTab('edit')}
            aria-label="Edit profile"
            title="Edit profile"
            className="nav-icon"
          >
            <MaterialIcon name="edit" size="md" />
          </Button>
        ) : (
          <Link to="/explore/search">
            <Button variant="secondary" size="sm">
              <MaterialIcon name="explore" size="sm" />
              <span className="hidden sm:inline">Discover</span>
            </Button>
          </Link>
        )
      }
      rightRail={
        <div className="flex flex-col gap-gutter-md">
          <Card surface="low" className="flex flex-col gap-gutter-sm">
            <div className="flex items-center gap-gutter-xs">
              <MaterialIcon
                name="verified_user"
                size="md"
                className="text-light-primary dark:text-dark-primary"
              />
              <h2 className="font-title text-title-sm">Safety & Identity</h2>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              TechTotsGen profiles keep your email private while letting mentors, families, and clubs connect around shared projects.
            </p>
            <div className="flex flex-col gap-gutter-xs pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
              <Link
                to="/profile/settings"
                className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline flex items-center justify-between"
              >
                <span>Privacy & theme controls</span>
                <MaterialIcon name="chevron_right" size="sm" />
              </Link>
              <Link
                to="/profile/help"
                className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface flex items-center justify-between"
              >
                <span>Help & safety reporting</span>
                <MaterialIcon name="chevron_right" size="sm" />
              </Link>
            </div>
          </Card>
        </div>
      }
    >
      <div className="flex flex-col gap-gutter-lg">
        {errorMsg && <ErrorBanner message={errorMsg} onRetry={loadBundle} />}
        {actionMsg && <SuccessBanner title="Updated" message={actionMsg} />}

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : !bundle ? (
          <EmptyState
            icon="person_off"
            title="Builder profile not found"
            description="This username may have changed or the profile is currently private."
            action={
              <Link to="/explore/search">
                <Button variant="primary">Explore TechTotsGen</Button>
              </Link>
            }
          />
        ) : (
          <>
            {/* Identity Hero Card */}
            <Card surface="low" className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-gutter-md">
                <div className="flex flex-wrap sm:flex-nowrap items-start gap-gutter-md min-w-0 flex-1">
                  <Avatar
                    src={bundle.profile.avatarUrl}
                    name={bundle.profile.displayName || bundle.profile.username || 'Builder'}
                    size="xl"
                  />
                  <div className="flex flex-col gap-gutter-xs min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface break-words">
                        {bundle.profile.displayName || bundle.profile.username || 'TechTotsGen Builder'}
                      </h1>
                      <Badge variant="neutral">
                        {ROLE_LABELS[bundle.profile.primaryRole] ?? 'Learner'}
                      </Badge>
                      {bundle.profile.platformRole !== 'user' && (
                        <Badge variant="success">
                          {bundle.profile.platformRole === 'admin' ? 'Admin' : 'Moderator'}
                        </Badge>
                      )}
                      {bundle.profile.isMinor && isOwnProfile && (
                        <Badge variant="warning">Youth Safeguard</Badge>
                      )}
                    </div>

                    <span className="font-mono text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      @{bundle.profile.username || 'builder'}
                    </span>

                    <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface max-w-2xl mt-1">
                      {bundle.profile.bio ||
                        'Exploring engineering, creative code, and weekly study challenges on TechTotsGen.'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
                  {isOwnProfile ? (
                    <>
                      <Button variant="primary" size="sm" onClick={() => setActiveTab('edit')}>
                        <MaterialIcon name="edit" size="sm" />
                        <span>Edit profile</span>
                      </Button>
                      <Link to="/profile/settings">
                        <Button variant="secondary" size="sm">
                          <MaterialIcon name="settings" size="sm" />
                          <span>Settings</span>
                        </Button>
                      </Link>
                    </>
                  ) : (
                    <>
                      <Button
                        variant={bundle.viewerIsFollowing ? 'secondary' : 'primary'}
                        size="sm"
                        disabled={followBusy}
                        onClick={handleToggleFollow}
                      >
                        <MaterialIcon
                          name={bundle.viewerIsFollowing ? 'check' : 'person_add'}
                          size="sm"
                        />
                        <span>{bundle.viewerIsFollowing ? 'Following' : 'Follow'}</span>
                      </Button>
                      <Link to="/chats">
                        <Button variant="secondary" size="sm">
                          <MaterialIcon name="mail" size="sm" />
                          <span>Message</span>
                        </Button>
                      </Link>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={blockBusy}
                        onClick={handleToggleBlock}
                      >
                        <MaterialIcon name="block" size="sm" />
                        <span>{bundle.viewerHasBlocked ? 'Unblock' : 'Block'}</span>
                      </Button>
                    </>
                  )}
                </div>
              </div>

              {/* Stats Row */}
              <div className="grid grid-cols-3 gap-gutter-sm sm:gap-gutter-md pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
                <div className="flex flex-col">
                  <span className="font-headline text-title-lg tabular-nums">
                    {bundle.followersCount}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Followers
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="font-headline text-title-lg tabular-nums">
                    {bundle.followingCount}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Following
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="font-headline text-title-lg tabular-nums">
                    {bundle.projectsCount}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Projects
                  </span>
                </div>
              </div>
            </Card>

            {/* Profile Sub-navigation Tabs */}
            <Tabs
              items={tabItems}
              activeId={activeTab}
              onChange={(id) => setActiveTab(id as ProfileTab)}
            />

            {/* Tab 1: Activity */}
            {activeTab === 'activity' && (
              <div className="flex flex-col gap-gutter-md">
                {bundle.posts.length === 0 ? (
                  <EmptyState
                    icon="article"
                    title="No published posts yet"
                    description={
                      isOwnProfile
                        ? 'Share your first milestone, study note, or hardware update from the Home feed.'
                        : `@${bundle.profile.username} has not shared public posts yet.`
                    }
                    action={
                      isOwnProfile ? (
                        <Link to="/home">
                          <Button variant="primary">Go to Home feed</Button>
                        </Link>
                      ) : undefined
                    }
                  />
                ) : (
                  bundle.posts.map((post) => (
                    <Card key={post.id} surface="low" interactive className="flex flex-col gap-gutter-sm">
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <div className="flex items-center gap-gutter-xs flex-wrap">
                          {post.communityName && (
                            <Badge variant="neutral">{post.communityName}</Badge>
                          )}
                          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {formatDateShort(post.createdAt)}
                          </span>
                        </div>
                        <Link
                          to={`/posts/${post.id}`}
                          className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
                        >
                          Open thread
                        </Link>
                      </div>

                      {post.title && (
                        <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                          {post.title}
                        </h3>
                      )}

                      <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {post.body}
                      </p>

                      {post.topicTags.length > 0 && (
                        <div className="flex flex-wrap gap-x-gutter-sm gap-y-1 pt-1">
                          {post.topicTags.map((tag) => (
                            <span
                              key={tag}
                              className="font-label text-label-md text-light-primary dark:text-dark-primary"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        <span>{post.likesCount} likes</span>
                        <span>{post.commentsCount} comments</span>
                        <span>{post.savesCount} saves</span>
                      </div>
                    </Card>
                  ))
                )}
              </div>
            )}

            {/* Tab 2: Saved */}
            {activeTab === 'saved' && (
              <div className="flex flex-col gap-gutter-md">
                {!isOwnProfile ? (
                  <EmptyState
                    icon="lock"
                    title="Saved bookmarks are private"
                    description="Only the account owner can view their saved lessons, resources, and scripture bookmarks."
                  />
                ) : bundle.savedItems.length === 0 ? (
                  <EmptyState
                    icon="bookmark_border"
                    title="Nothing bookmarked yet"
                    description="Save posts, videos, resources, or Bible passages to revisit them quickly here."
                    action={
                      <Link to="/explore/resources">
                        <Button variant="secondary">Browse Resources</Button>
                      </Link>
                    }
                  />
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                    {bundle.savedItems.map((item) => (
                      <Card key={item.id} surface="low" interactive className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-gutter-md">
                        <div className="flex items-start gap-gutter-sm min-w-0 flex-1">
                          <div className="w-10 h-10 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center shrink-0 text-light-primary dark:text-dark-primary">
                            <MaterialIcon
                              name={
                                item.itemType === 'bible'
                                  ? 'menu_book'
                                  : item.itemType === 'video'
                                    ? 'play_circle'
                                    : item.itemType === 'resource'
                                      ? 'library_books'
                                      : 'article'
                              }
                              size="md"
                            />
                          </div>
                          <div className="flex flex-col gap-0.5 min-w-0">
                            <h3 className="font-title text-title-sm break-words">{item.title}</h3>
                            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {item.subtitle}
                            </span>
                            <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {formatDateShort(item.savedAt)}
                            </span>
                          </div>
                        </div>
                        <Link to={item.targetPath} className="shrink-0">
                          <Button variant="secondary" size="sm">
                            Open
                          </Button>
                        </Link>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab 3: Badges */}
            {activeTab === 'badges' && (
              <div className="flex flex-col gap-gutter-md">
                {bundle.achievements.length === 0 ? (
                  <EmptyState
                    icon="workspace_premium"
                    title="No badges unlocked yet"
                    description="Complete Arcade challenges, reading plans, or project milestones to earn verified TechTotsGen badges."
                    action={
                      <Link to="/learning/games">
                        <Button variant="primary">Visit Arcade</Button>
                      </Link>
                    }
                  />
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                    {bundle.achievements.map((ach) => (
                      <Card key={ach.id} surface="low" className="flex items-start gap-gutter-md">
                        <div className="w-12 h-12 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center shrink-0 text-light-primary dark:text-dark-primary">
                          <MaterialIcon name={ach.icon || 'workspace_premium'} size="lg" />
                        </div>
                        <div className="flex flex-col gap-1 min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-title text-title-sm truncate">{ach.title}</h3>
                            <Badge variant="success">+{ach.xpReward} XP</Badge>
                          </div>
                          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {ach.description}
                          </p>
                          {ach.earnedAt && (
                            <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              Earned {formatDateShort(ach.earnedAt)}
                            </span>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab 4: Network */}
            {activeTab === 'network' && (
              <div className="flex flex-col gap-gutter-md">
                {bundle.network.length === 0 ? (
                  <EmptyState
                    icon="group"
                    title="No connections yet"
                    description="Follow mentors, educators, and fellow learners to grow your TechTotsGen study circle."
                    action={
                      <Link to="/explore/search">
                        <Button variant="primary">Find builders</Button>
                      </Link>
                    }
                  />
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                    {bundle.network.map((person) => (
                      <Card key={person.id} surface="low" interactive className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-gutter-md">
                        <div className="flex items-center gap-gutter-sm min-w-0 flex-1">
                          <Avatar src={person.avatarUrl} name={person.displayName} size="md" />
                          <div className="flex flex-col min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-title text-title-sm truncate">
                                {person.displayName}
                              </span>
                              {person.isMutual && <Badge variant="success">Mutual</Badge>}
                            </div>
                            <span className="font-mono text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                              @{person.username} · {ROLE_LABELS[person.primaryRole] ?? 'Learner'}
                            </span>
                          </div>
                        </div>
                        <Link to={`/profile/${person.username}`} className="shrink-0">
                          <Button variant="secondary" size="sm">
                            View
                          </Button>
                        </Link>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab 5: Edit Profile */}
            {activeTab === 'edit' && isOwnProfile && (
              <Card surface="low">
                <form onSubmit={handleSaveProfile} className="flex flex-col gap-gutter-lg max-w-2xl">
                  <div>
                    <h2 className="font-title text-title-lg">Edit Public Profile</h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                      Update how your name, handle, avatar, and short bio appear across communities, projects, and comments.
                    </p>
                  </div>

                  {/* Avatar picker */}
                  <div className="flex flex-col gap-gutter-sm">
                    <span className="font-label text-label-md">Profile avatar</span>
                    <div className="flex flex-wrap items-center gap-gutter-md">
                      <Avatar
                        src={editAvatarUrl}
                        name={editDisplayName || editUsername || 'Builder'}
                        size="xl"
                      />
                      <div className="flex flex-col gap-gutter-xs">
                        <div className="flex flex-wrap items-center gap-gutter-xs">
                          {PRESET_AVATARS.map((preset) => (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => setEditAvatarUrl(preset.url)}
                              className={`p-1 rounded-full border cursor-pointer transition-colors ${
                                editAvatarUrl === preset.url
                                  ? 'border-light-primary dark:border-dark-primary ring-2 ring-light-primary/30 dark:ring-dark-primary/30'
                                  : 'border-light-outline-variant dark:border-dark-outline-variant'
                              }`}
                              title={preset.label}
                            >
                              <img
                                src={preset.url}
                                alt={preset.label}
                                className="w-8 h-8 rounded-full"
                              />
                            </button>
                          ))}
                        </div>
                        <label className="inline-flex items-center gap-1.5 font-label text-label-md text-light-primary dark:text-dark-primary cursor-pointer hover:underline">
                          <MaterialIcon name="upload" size="sm" />
                          <span>{uploadingAvatar ? 'Uploading photo...' : 'Upload custom JPG, PNG, or WebP'}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleAvatarUpload}
                            disabled={uploadingAvatar}
                            className="sr-only"
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  <Input
                    label="Display name"
                    value={editDisplayName}
                    onChange={(e) => setEditDisplayName(e.target.value)}
                    error={editFieldErrors.displayName}
                    required
                  />

                  <div className="flex flex-col gap-1">
                    <Input
                      label="Username"
                      value={editUsername}
                      onChange={(e) => setEditUsername(e.target.value)}
                      error={editFieldErrors.username}
                      hint="3–20 characters: letters, numbers, and underscores only."
                      required
                    />
                    {usernameStatus === 'checking' && (
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Checking availability...
                      </span>
                    )}
                    {usernameStatus === 'available' && (
                      <span className="font-body text-body-sm text-light-success dark:text-dark-success">
                        @{editUsername.trim()} is available
                      </span>
                    )}
                    {usernameStatus === 'taken' && (
                      <span className="font-body text-body-sm text-light-error dark:text-dark-error">
                        @{editUsername.trim()} is already in use
                      </span>
                    )}
                  </div>

                  <Textarea
                    label="Bio"
                    rows={3}
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    error={editFieldErrors.bio}
                    placeholder="Tell fellow learners and mentors what you're building or studying..."
                  />

                  <div className="flex items-center gap-gutter-sm">
                    <Button type="submit" variant="primary" disabled={savingProfile || uploadingAvatar}>
                      <MaterialIcon name="save" size="sm" />
                      <span>{savingProfile ? 'Saving...' : 'Save profile'}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setActiveTab('activity')}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              </Card>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
