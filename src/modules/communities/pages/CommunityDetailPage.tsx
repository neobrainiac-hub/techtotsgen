import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingSkeleton,
  MaterialIcon,
  Modal,
  Tabs,
  Textarea,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import {
  applyOptimisticCommunityJoin,
  applyOptimisticPostDelete,
  applyOptimisticPostLike,
  applyOptimisticPostSave,
  applyOptimisticPostUpdate,
  executeWithRollback,
} from '../../../lib/optimistic';
import { formatAuthError } from '../../../services/authService';
import {
  createCommunityDiscussion,
  createDiscussionSchema,
  fetchCommunityBySlug,
  fetchCommunityChatMessages,
  fetchCommunityDiscussions,
  sendCommunityChatMessage,
  subscribeCommunityChat,
  toggleJoinCommunity,
} from '../../../services/communitiesService';
import {
  addCommunityChatroom,
  fetchCommunityChatrooms,
  removeCommunityChatroom,
  renameCommunityChatroom,
  type CommunityChatroom,
} from '../../../services/communityChannels';
import {
  deletePost,
  fetchHomeFeed,
  formatRelativeTime,
  togglePostBookmark,
  togglePostReaction,
  updatePost,
} from '../../../services/socialService';
import type {
  CommunityChatMessage,
  CommunityDiscussion,
  CommunitySummary,
  FeedPost,
} from '../../../types/domain';
import { CreatePostModal } from '../../home/components/CreatePostModal';
import { PostCard } from '../../home/components/PostCard';

type CommunityTab = 'feed' | 'discussions' | 'chat';

export function CommunityDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user, profile, isConfigured } = useAuth();

  const [community, setCommunity] = useState<CommunitySummary | null>(null);
  const [activeTab, setActiveTab] = useState<CommunityTab>('feed');
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [discussions, setDiscussions] = useState<CommunityDiscussion[]>([]);
  const [chatrooms, setChatrooms] = useState<CommunityChatroom[]>([]);
  const [activeChannel, setActiveChannel] = useState<string>('');
  const [messages, setMessages] = useState<CommunityChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [channelModalOpen, setChannelModalOpen] = useState(false);
  const [channelModalMode, setChannelModalMode] = useState<'create' | 'rename'>('create');
  const [channelName, setChannelName] = useState('');
  const [channelEditId, setChannelEditId] = useState<string | null>(null);
  const [channelError, setChannelError] = useState<string | null>(null);
  const [savingChannel, setSavingChannel] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const [postModalOpen, setPostModalOpen] = useState(false);
  const [showDiscussionForm, setShowDiscussionForm] = useState(false);
  const [discTitle, setDiscTitle] = useState('');
  const [discBody, setDiscBody] = useState('');
  const [discError, setDiscError] = useState<string | null>(null);
  const [submittingDisc, setSubmittingDisc] = useState(false);

  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);

  const loadCommunity = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    try {
      const commRes = await fetchCommunityBySlug(slug, user?.id ?? null);
      setCommunity(commRes.community);
      if (commRes.community) {
        const [feedRes, discRes, rooms] = await Promise.all([
          fetchHomeFeed({
            filter: 'all',
            viewerId: user?.id ?? null,
            communityId: commRes.community.id,
          }),
          fetchCommunityDiscussions(commRes.community.id),
          fetchCommunityChatrooms(commRes.community.id),
        ]);
        setPosts(feedRes.posts);
        setDiscussions(discRes);
        setChatrooms(rooms);
        setActiveChannel((prev) =>
          prev && rooms.some((room) => room.name === prev)
            ? prev
            : rooms[0]?.name ?? '',
        );
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [slug, user?.id]);

  useEffect(() => {
    void loadCommunity();
  }, [loadCommunity]);

  useEffect(() => {
    if (chatrooms.length === 0) return;
    if (!chatrooms.some((room) => room.name === activeChannel)) {
      setActiveChannel(chatrooms[0].name);
    }
  }, [chatrooms, activeChannel]);

  useEffect(() => {
    if (!community) return;
    let active = true;
    fetchCommunityChatMessages(community.id, activeChannel)
      .then((rows) => {
        if (active) setMessages(rows);
      })
      .catch((err) => {
        if (active) setError(formatAuthError(err));
      });

    const unsubscribe = subscribeCommunityChat(community.id, activeChannel, (incoming) => {
      setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [activeChannel, community]);

  const handleToggleJoin = async () => {
    if (!community) return;
    if (isConfigured && !user) {
      navigate(`/auth/signin?next=/communities/${community.slug}`);
      return;
    }
    if (community.viewerMembershipStatus === 'banned') {
      setError('You cannot rejoin this community because your membership was banned.');
      return;
    }

    const prevCommunity = community;
    const nextStatus = community.viewerMembershipStatus === 'active' ? 'none' : 'active';
    setError(null);
    await executeWithRollback({
      snapshot: prevCommunity,
      optimisticValue: applyOptimisticCommunityJoin(prevCommunity, nextStatus),
      applyState: setCommunity,
      commit: async () => {
        if (isConfigured && user) {
          await toggleJoinCommunity(
            prevCommunity.id,
            user.id,
            prevCommunity.viewerMembershipStatus,
          );
        }
      },
      onError: (err) => {
        setError(formatAuthError(err));
      },
    });
  };

  const handleTogglePostLike = async (target: FeedPost) => {
    const prevPosts = posts;
    setError(null);
    await executeWithRollback({
      snapshot: prevPosts,
      optimisticValue: applyOptimisticPostLike(prevPosts, target.id),
      applyState: setPosts,
      commit: async () => {
        if (isConfigured && user) {
          await togglePostReaction(target.id, user.id, target.viewerHasLiked);
        }
      },
      onError: (err) => {
        setError(formatAuthError(err));
      },
    });
  };

  const handleTogglePostSave = async (target: FeedPost) => {
    const prevPosts = posts;
    setError(null);
    await executeWithRollback({
      snapshot: prevPosts,
      optimisticValue: applyOptimisticPostSave(prevPosts, target.id),
      applyState: setPosts,
      commit: async () => {
        if (isConfigured && user) {
          await togglePostBookmark(target.id, user.id, target.viewerHasSaved);
        }
      },
      onError: (err) => {
        setError(formatAuthError(err));
      },
    });
  };

  const handleUpdateCommunityPost = async (postId: string, nextBody: string) => {
    const prevPosts = posts;
    setError(null);
    await executeWithRollback({
      snapshot: prevPosts,
      optimisticValue: applyOptimisticPostUpdate(prevPosts, postId, nextBody),
      applyState: setPosts,
      commit: async () => {
        if (isConfigured && user) {
          await updatePost(postId, user.id, nextBody);
        }
      },
      onError: (err) => {
        setError(formatAuthError(err));
      },
      rethrow: true,
    });
  };

  const handleDeleteCommunityPost = async (postId: string) => {
    const prevPosts = posts;
    setError(null);
    await executeWithRollback({
      snapshot: prevPosts,
      optimisticValue: applyOptimisticPostDelete(prevPosts, postId),
      applyState: setPosts,
      commit: async () => {
        if (isConfigured && user) {
          await deletePost(postId, user.id);
        }
      },
      onError: (err) => {
        setError(formatAuthError(err));
      },
      rethrow: true,
    });
  };

  const handleCreateDiscussion = async (e: FormEvent) => {
    e.preventDefault();
    if (!community) return;
    setDiscError(null);

    const parsed = createDiscussionSchema.safeParse({ title: discTitle, body: discBody });
    if (!parsed.success) {
      setDiscError(parsed.error.issues[0]?.message || 'Please complete your discussion post.');
      return;
    }

    const authorSummary = {
      id: user?.id ?? 'preview-current-user',
      displayName: profile?.displayName || profile?.username || 'Jordan Cole',
      username: profile?.username || 'jordan_builds',
      avatarUrl: profile?.avatarUrl ?? null,
      primaryRole: profile?.primaryRole ?? 'learner',
    };

    if (!isConfigured || !user) {
      setDiscussions((prev) => [
        {
          id: `preview-disc-${Date.now()}`,
          communityId: community.id,
          authorId: authorSummary.id,
          author: authorSummary,
          title: parsed.data.title,
          body: parsed.data.body,
          isPinned: false,
          isLocked: false,
          repliesCount: 0,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setDiscTitle('');
      setDiscBody('');
      setShowDiscussionForm(false);
      return;
    }

    setSubmittingDisc(true);
    try {
      const created = await createCommunityDiscussion({
        communityId: community.id,
        authorId: user.id,
        authorSummary,
        title: parsed.data.title,
        body: parsed.data.body,
      });
      setDiscussions((prev) => [created, ...prev]);
      setDiscTitle('');
      setDiscBody('');
      setShowDiscussionForm(false);
    } catch (err) {
      setDiscError(formatAuthError(err));
    } finally {
      setSubmittingDisc(false);
    }
  };

  const handleSendChat = async (e: FormEvent) => {
    e.preventDefault();
    if (!community) return;
    const trimmed = chatInput.trim();
    if (!trimmed) return;

    const senderSummary = {
      id: user?.id ?? 'preview-current-user',
      displayName: profile?.displayName || profile?.username || 'Jordan Cole',
      username: profile?.username || 'jordan_builds',
      avatarUrl: profile?.avatarUrl ?? null,
      primaryRole: profile?.primaryRole ?? 'learner',
    };

    if (!isConfigured || !user) {
      setMessages((prev) => [
        ...prev,
        {
          id: `preview-msg-${Date.now()}`,
          communityId: community.id,
          channelName: activeChannel,
          senderId: senderSummary.id,
          sender: senderSummary,
          body: trimmed,
          createdAt: new Date().toISOString(),
        },
      ]);
      setChatInput('');
      return;
    }

    setSendingChat(true);
    try {
      const sent = await sendCommunityChatMessage({
        communityId: community.id,
        channelName: activeChannel,
        senderId: user.id,
        senderSummary,
        body: trimmed,
      });
      setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
      setChatInput('');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSendingChat(false);
    }
  };

  const openCreateChannel = () => {
    setChannelModalMode('create');
    setChannelEditId(null);
    setChannelName('');
    setChannelError(null);
    setChannelModalOpen(true);
  };

  const openRenameChannel = (room: CommunityChatroom) => {
    setChannelModalMode('rename');
    setChannelEditId(room.id);
    setChannelName(room.name);
    setChannelError(null);
    setChannelModalOpen(true);
  };

  const handleSaveChannel = async (e: FormEvent) => {
    e.preventDefault();
    if (!community) return;
    setChannelError(null);
    setSavingChannel(true);
    try {
      const next =
        channelModalMode === 'create'
          ? await addCommunityChatroom(community.id, chatrooms, channelName)
          : await renameCommunityChatroom(
              community.id,
              chatrooms,
              channelEditId ?? '',
              channelName,
            );
      setChatrooms(next);
      if (channelModalMode === 'create') {
        const created = next[next.length - 1];
        if (created) setActiveChannel(created.name);
      } else if (channelEditId) {
        const renamed = next.find((room) => room.id === channelEditId);
        if (renamed) setActiveChannel(renamed.name);
      }
      setChannelModalOpen(false);
    } catch (err) {
      setChannelError(formatAuthError(err));
    } finally {
      setSavingChannel(false);
    }
  };

  const handleRemoveChannel = async (room: CommunityChatroom) => {
    if (!community) return;
    setError(null);
    try {
      const next = await removeCommunityChatroom(community.id, chatrooms, room.id);
      setChatrooms(next);
      setConfirmRemoveId(null);
      if (activeChannel === room.name) {
        setActiveChannel(next[0]?.name ?? '');
      }
    } catch (err) {
      setError(formatAuthError(err));
    }
  };

  const isMember = community?.viewerMembershipStatus === 'active';
  const canParticipate = !isConfigured || isMember;
  const canManage =
    community?.viewerRole === 'owner' ||
    community?.viewerRole === 'moderator' ||
    !isConfigured;

  return (
    <AppShell
      title={community?.name || 'Community'}
      primaryAction={
        community &&
        canParticipate && (
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setPostModalOpen(true)}
          >
            <MaterialIcon name="add" size="md" />
            <span className="hidden sm:inline">Post update</span>
            <span className="sm:hidden">Post</span>
          </Button>
        )
      }
    >
      <div className="max-w-5xl flex flex-col gap-gutter-lg">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <Link
            to="/explore/communities"
            className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
          >
            <MaterialIcon name="arrow_back" size="md" />
            <span>Back to Communities</span>
          </Link>

          {community && canManage && (
            <Link
              to={`/explore/communities/${community.slug}/manage`}
              className="inline-flex items-center gap-1.5 font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline"
            >
              <MaterialIcon name="tune" size="md" />
              <span>Members &amp; moderation</span>
            </Link>
          )}
        </div>

        {error && <ErrorBanner title="Community update error" message={error} />}

        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : !community ? (
          <EmptyState
            icon="groups"
            title="Community not found"
            description="This community may be private or no longer exists."
            action={
              <Link to="/explore/communities">
                <Button variant="primary">Browse directory</Button>
              </Link>
            }
          />
        ) : (
          <>
            {/* Community Banner */}
            <Card surface="low" padding="none" className="overflow-hidden">
              {community.coverUrl && !coverFailed ? (
                <img
                  src={community.coverUrl}
                  alt={community.name}
                  referrerPolicy="no-referrer"
                  onError={() => setCoverFailed(true)}
                  className="w-full h-44 object-cover"
                />
              ) : (
                <div className="w-full h-44 bg-light-primary-container/35 dark:bg-dark-surface-container flex items-center justify-center">
                  <MaterialIcon name="groups" size="xl" className="text-light-primary dark:text-dark-primary" />
                </div>
              )}

              <div className="p-gutter-md sm:p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
                <div className="flex flex-col gap-1">
                  <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                    {community.name}
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {community.membersCount.toLocaleString()} members ·{' '}
                    {community.youthSafeOnly ? 'Youth-Safe Moderated' : 'Open'} ·{' '}
                    {community.isPrivate ? 'Private' : 'Public'}
                  </p>
                </div>

                <Button
                  type="button"
                  variant={isMember ? 'secondary' : 'primary'}
                  disabled={
                    community.viewerMembershipStatus === 'banned' ||
                    (!isMember && community.isPrivate && isConfigured)
                  }
                  onClick={handleToggleJoin}
                >
                  {community.viewerMembershipStatus === 'banned'
                    ? 'Restricted'
                    : isMember
                      ? 'Joined'
                      : community.isPrivate
                        ? 'Invite only'
                        : 'Join community'}
                </Button>
              </div>
            </Card>

            {/* Workspace Tabs */}
            <Tabs
              activeId={activeTab}
              onChange={(id) => setActiveTab(id as CommunityTab)}
              items={[
                { id: 'feed', label: 'Feed', icon: 'dynamic_feed' },
                { id: 'discussions', label: 'Discussions', icon: 'forum' },
                { id: 'chat', label: 'Chatrooms', icon: 'chat' },
              ]}
            />

            {/* Tab 1: Community Feed */}
            {activeTab === 'feed' && (
              <section className="flex flex-col gap-gutter-md">
                {posts.length === 0 ? (
                  <EmptyState
                    icon="dynamic_feed"
                    title="No posts in this community yet"
                    description="Share a project update or question with fellow members."
                    action={
                      canParticipate ? (
                        <Button variant="primary" onClick={() => setPostModalOpen(true)}>
                          Post update
                        </Button>
                      ) : (
                        <Button
                          variant="primary"
                          disabled={
                            community.viewerMembershipStatus === 'banned' ||
                            community.isPrivate
                          }
                          onClick={handleToggleJoin}
                        >
                          {community.viewerMembershipStatus === 'banned'
                            ? 'Restricted'
                            : community.isPrivate
                              ? 'Invite only'
                              : 'Join community'}
                        </Button>
                      )
                    }
                  />
                ) : (
                  posts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      currentUserId={user?.id ?? profile?.id ?? 'preview-current-user'}
                      onToggleLike={handleTogglePostLike}
                      onToggleSave={handleTogglePostSave}
                      onUpdatePost={handleUpdateCommunityPost}
                      onDeletePost={handleDeleteCommunityPost}
                    />
                  ))
                )}
              </section>
            )}

            {/* Tab 2: Discussions */}
            {activeTab === 'discussions' && (
              <section className="flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Structured questions &amp; mentor guides
                  </span>
                  {canParticipate ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setShowDiscussionForm((prev) => !prev)}
                    >
                      {showDiscussionForm ? 'Cancel' : 'Start discussion'}
                    </Button>
                  ) : (
                    <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Join community to start discussions
                    </span>
                  )}
                </div>

                {showDiscussionForm && canParticipate && (
                  <Card surface="low" padding="lg">
                    <form onSubmit={handleCreateDiscussion} className="flex flex-col gap-gutter-sm" noValidate>
                      <Input
                        label="Topic title"
                        value={discTitle}
                        onChange={(e) => setDiscTitle(e.target.value)}
                        placeholder="e.g., Best beginner microcontroller for Python?"
                        required
                      />
                      <Textarea
                        label="Question or topic details"
                        rows={3}
                        value={discBody}
                        onChange={(e) => setDiscBody(e.target.value)}
                        placeholder="Add context so mentors and peers can help..."
                        required
                      />
                      {discError && <ErrorBanner title="Could not post topic" message={discError} />}
                      <div className="flex justify-end">
                        <Button type="submit" variant="primary" disabled={submittingDisc}>
                          {submittingDisc ? 'Posting...' : 'Publish discussion'}
                        </Button>
                      </div>
                    </form>
                  </Card>
                )}

                {discussions.length === 0 ? (
                  <EmptyState
                    icon="forum"
                    title="No discussions started yet"
                    description="Ask a question or kick off a study thread for this community."
                    action={
                      canParticipate ? (
                        <Button variant="primary" onClick={() => setShowDiscussionForm(true)}>
                          Start discussion
                        </Button>
                      ) : (
                        <Button
                          variant="primary"
                          disabled={
                            community.viewerMembershipStatus === 'banned' ||
                            community.isPrivate
                          }
                          onClick={handleToggleJoin}
                        >
                          {community.viewerMembershipStatus === 'banned'
                            ? 'Restricted'
                            : community.isPrivate
                              ? 'Invite only'
                              : 'Join community'}
                        </Button>
                      )
                    }
                  />
                ) : (
                  discussions.map((disc) => (
                    <Card key={disc.id} surface="low" padding="md" className="flex flex-col gap-gutter-xs">
                      <div className="flex items-start justify-between gap-gutter-sm">
                        <div className="flex flex-col gap-0.5">
                          <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                            {disc.title}
                          </h3>
                          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            Started by {disc.author.displayName} · {formatRelativeTime(disc.createdAt)} ·{' '}
                            {disc.repliesCount} replies
                          </span>
                        </div>
                        <span className="font-label text-label-md text-light-primary dark:text-dark-primary shrink-0">
                          {disc.isPinned ? 'Pinned' : 'Open'}
                        </span>
                      </div>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {disc.body}
                      </p>
                    </Card>
                  ))
                )}
              </section>
            )}

            {/* Tab 3: Community Chatrooms */}
            {activeTab === 'chat' && (
              <section className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md">
                <Card surface="low" padding="md" className="md:col-span-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Channels
                    </span>
                    {canManage && (
                      <Button type="button" variant="ghost" size="sm" onClick={openCreateChannel}>
                        <MaterialIcon name="add" size="sm" />
                        <span>New</span>
                      </Button>
                    )}
                  </div>
                  <div className="flex md:flex-col gap-1.5 md:gap-1 overflow-x-auto no-scrollbar pb-1 md:pb-0">
                    {chatrooms.map((room) => {
                      const active = activeChannel === room.name;
                      const confirming = confirmRemoveId === room.id;
                      return (
                        <div
                          key={room.id}
                          className={`flex items-center gap-0.5 rounded-lg shrink-0 transition-colors ${
                            active
                              ? 'bg-light-primary-container text-light-on-primary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container'
                              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setActiveChannel(room.name)}
                            aria-pressed={active}
                            className="text-left min-h-[38px] pl-gutter-sm pr-1.5 py-1.5 font-label text-label-md md:text-label-lg whitespace-nowrap cursor-pointer"
                          >
                            # {room.name}
                          </button>
                          {canManage && !confirming && (
                            <>
                              <button
                                type="button"
                                aria-label={`Rename #${room.name}`}
                                title="Rename chatroom"
                                onClick={() => openRenameChannel(room)}
                                className="inline-flex items-center justify-center w-7 h-7 rounded-md hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                              >
                                <MaterialIcon name="edit" size="sm" />
                              </button>
                              {chatrooms.length > 1 && (
                                <button
                                  type="button"
                                  aria-label={`Delete #${room.name}`}
                                  title="Delete chatroom"
                                  onClick={() => setConfirmRemoveId(room.id)}
                                  className="inline-flex items-center justify-center w-7 h-7 mr-1 rounded-md hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                                >
                                  <MaterialIcon name="delete_outline" size="sm" />
                                </button>
                              )}
                            </>
                          )}
                          {confirming && (
                            <span className="flex items-center gap-1 pr-1.5">
                              <button
                                type="button"
                                onClick={() => void handleRemoveChannel(room)}
                                className="font-label text-[11px] font-semibold text-light-error dark:text-dark-error cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveId(null)}
                                className="font-label text-[11px] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </Card>

                <Card
                  surface="low"
                  padding="md"
                  className="md:col-span-8 flex flex-col justify-between gap-gutter-md min-h-[280px]"
                >
                  <div className="flex flex-col gap-gutter-sm">
                    {messages.length === 0 ? (
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        No messages in #{activeChannel} yet. Say hello to start the conversation.
                      </p>
                    ) : (
                      messages.map((msg) => (
                        <div key={msg.id} className="flex items-start gap-gutter-sm">
                          <Link
                            to={`/profile/${msg.sender.username}`}
                            aria-label={`View ${msg.sender.displayName}'s profile`}
                            className="shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60"
                          >
                            <Avatar src={msg.sender.avatarUrl} name={msg.sender.displayName} size="sm" />
                          </Link>
                          <div className="flex flex-col min-w-0">
                            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                              <Link
                                to={`/profile/${msg.sender.username}`}
                                className="hover:underline"
                              >
                                {msg.sender.displayName}
                              </Link>{' '}
                              ·{' '}
                              <span className="font-normal text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                                {formatRelativeTime(msg.createdAt)}
                              </span>
                            </span>
                            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                              {msg.body}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {isConfigured && !isMember ? (
                    <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant min-w-0">
                        Join this community to send messages in #{activeChannel}.
                      </span>
                      <Button type="button" variant="primary" size="sm" onClick={handleToggleJoin}>
                        Join community
                      </Button>
                    </div>
                  ) : (
                    <form onSubmit={handleSendChat} className="flex gap-gutter-sm">
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder={`Message #${activeChannel}`}
                        aria-label={`Message #${activeChannel}`}
                        className="flex-1 min-w-0 min-h-[44px] md:min-h-[40px] px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant shadow-xs text-base md:text-body-md focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
                      />
                      <Button type="submit" variant="primary" disabled={sendingChat || !chatInput.trim()}>
                        {sendingChat ? 'Sending...' : 'Send'}
                      </Button>
                    </form>
                  )}
                </Card>
              </section>
            )}
          </>
        )}
      </div>

      <Modal
        open={channelModalOpen}
        onClose={() => setChannelModalOpen(false)}
        title={channelModalMode === 'create' ? 'Create chatroom' : 'Rename chatroom'}
      >
        <form onSubmit={handleSaveChannel} className="flex flex-col gap-gutter-md" noValidate>
          {channelError && <ErrorBanner title="Could not save chatroom" message={channelError} />}
          <Input
            label="Chatroom name"
            value={channelName}
            onChange={(e) => setChannelName(e.target.value)}
            placeholder="e.g., robotics-help"
            hint="Members will see this room in the Chatrooms tab."
            required
          />
          <div className="flex justify-end gap-gutter-sm">
            <Button type="button" variant="ghost" onClick={() => setChannelModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={savingChannel}>
              {savingChannel
                ? 'Saving...'
                : channelModalMode === 'create'
                  ? 'Create chatroom'
                  : 'Save name'}
            </Button>
          </div>
        </form>
      </Modal>

      {community && (
        <CreatePostModal
          open={postModalOpen}
          onClose={() => setPostModalOpen(false)}
          communities={[community]}
          defaultCommunityId={community.id}
          onCreated={(created) => {
            if (created.moderationStatus === 'approved') {
              setPosts((prev) => [created, ...prev]);
            }
          }}
        />
      )}
    </AppShell>
  );
}
