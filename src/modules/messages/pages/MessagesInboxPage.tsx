import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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
  Modal,
  Tabs,
  Textarea,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { useNotificationCenter } from '../../../contexts/NotificationCenterContext';
import { formatAuthError } from '../../../services/authService';
import { searchCreators } from '../../../services/discoverService';
import {
  markConversationNotificationsRead,
  markConversationRead,
} from '../../../services/notificationsService';
import {
  createGroupConversation,
  createGroupSchema,
  deleteDirectMessage,
  editDirectMessage,
  fetchConversationMessages,
  fetchConversationsInbox,
  recordPreviewConversation,
  recordPreviewMessage,
  respondToMessageRequest,
  sendDirectMessage,
  startDirectConversation,
  subscribeConversationMessages,
  toggleMessageReaction,
  updateConversationNickname,
  updateGroupConversationSettings,
  uploadMessageAttachment,
} from '../../../services/messagesService';
import type {
  ConversationSummary,
  DirectMessageItem,
  MessageAttachmentKind,
  SuggestedCreator,
} from '../../../types/domain';
import { useChatAppearance } from '../chatAppearance';
import { ChatAppearanceMenu } from '../components/ChatAppearanceMenu';
import { ChatComposer } from '../components/ChatComposer';
import { ForwardMessageModal } from '../components/ForwardMessageModal';
import {
  MessageBubble,
  buildForwardedBody,
  formatClockTime,
  formatMessagePreview,
  withForwardedBody,
} from '../components/MessageBubble';
import {
  applyMessageDelete,
  applyMessageEdit,
  applyMessageUpdate,
  applyReactionChangeToMessages,
  applyReactionToggle,
  buildReplyPreview,
  mediaLabelForKind,
  messageEditableText,
  messageKindForFile,
} from '../messageInteractions';

type InboxFolder = 'direct' | 'groups' | 'requests';
type ComposeMode = 'dm' | 'group';

export function MessagesInboxPage() {
  const { user, profile, isConfigured } = useAuth();
  const { refresh: refreshNotifications } = useNotificationCenter();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedConversationId = searchParams.get('conversation');
  const requestedFolder = searchParams.get('tab');

  const [folder, setFolder] = useState<InboxFolder>('direct');
  const [searchQuery, setSearchQuery] = useState('');
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<DirectMessageItem[]>([]);
  const [loadingInbox, setLoadingInbox] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [threadError, setThreadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [sending, setSending] = useState(false);
  const [replyingTo, setReplyingTo] = useState<DirectMessageItem | null>(null);
  const [editing, setEditing] = useState<DirectMessageItem | null>(null);
  const [forwardingMessage, setForwardingMessage] = useState<DirectMessageItem | null>(null);
  const [forwarding, setForwarding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const appearance = useChatAppearance(selectedId);
  const viewerId = user?.id ?? profile?.id ?? 'preview-current-user';

  // Shared media and files for the open conversation, built from the thread we
  // already loaded — no extra query, no new backend surface.
  const sharedMedia = useMemo(
    () => messages.filter((msg) => Boolean(msg.attachmentUrl) && Boolean(msg.attachmentKind)),
    [messages],
  );

  const [composeOpen, setComposeOpen] = useState(false);
  const [composeMode, setComposeMode] = useState<ComposeMode>('dm');
  const [targetUsername, setTargetUsername] = useState('');
  const [initialDmBody, setInitialDmBody] = useState('');
  const [groupTitle, setGroupTitle] = useState('');
  const [requireApproval, setRequireApproval] = useState(true);
  const [composeError, setComposeError] = useState<string | null>(null);
  const [submittingCompose, setSubmittingCompose] = useState(false);
  const [mobileView, setMobileView] = useState<'list' | 'thread'>('list');
  const [creatorResults, setCreatorResults] = useState<SuggestedCreator[]>([]);
  const [mediaPanelOpen, setMediaPanelOpen] = useState(false);
  const [nicknameOpen, setNicknameOpen] = useState(false);
  const [nicknameDraft, setNicknameDraft] = useState('');
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [savingNickname, setSavingNickname] = useState(false);

  // The destination rail and the account menu link straight to a folder.
  useEffect(() => {
    if (requestedFolder === 'groups' || requestedFolder === 'requests' || requestedFolder === 'direct') {
      setFolder(requestedFolder);
    }
  }, [requestedFolder]);

  const loadInbox = useCallback(async () => {
    setLoadingInbox(true);
    setError(null);
    try {
      const res = await fetchConversationsInbox(user?.id ?? null);
      setConversations(res.conversations);
      const requested = requestedConversationId
        ? res.conversations.find((c) => c.id === requestedConversationId) ?? null
        : null;
      setSelectedId((prev) => {
        if (requested) return requested.id;
        if (prev && res.conversations.some((c) => c.id === prev)) return prev;
        const firstAccepted = res.conversations.find(
          (c) => c.viewerRequestStatus === 'accepted',
        );
        return firstAccepted?.id ?? res.conversations[0]?.id ?? null;
      });
      if (requested) {
        setFolder(
          requested.viewerRequestStatus === 'pending'
            ? 'requests'
            : requested.type === 'group'
              ? 'groups'
              : 'direct',
        );
        setMobileView('thread');
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoadingInbox(false);
    }
  }, [user?.id, requestedConversationId]);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  const directThreads = useMemo(
    () =>
      conversations.filter(
        (c) => c.type === 'dm' && c.viewerRequestStatus === 'accepted',
      ),
    [conversations],
  );

  const groupThreads = useMemo(
    () =>
      conversations.filter(
        (c) => c.type === 'group' && c.viewerRequestStatus === 'accepted',
      ),
    [conversations],
  );

  const requestThreads = useMemo(
    () => conversations.filter((c) => c.viewerRequestStatus === 'pending'),
    [conversations],
  );

  const filteredFolderThreads = useMemo(() => {
    const base =
      folder === 'direct'
        ? directThreads
        : folder === 'groups'
          ? groupThreads
          : requestThreads;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.lastMessageText.toLowerCase().includes(q),
    );
  }, [directThreads, folder, groupThreads, requestThreads, searchQuery]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === selectedId) ?? null,
    [conversations, selectedId],
  );

  const activeDmPeerProfile = useMemo(
    () =>
      activeConversation?.type === 'dm'
        ? activeConversation.participants.find((p) => p.userId !== viewerId) ?? null
        : null,
    [activeConversation, viewerId],
  );

  const headerProfilePath =
    activeDmPeerProfile?.profile.username &&
    activeDmPeerProfile.profile.username !== 'member'
      ? `/profile/${activeDmPeerProfile.profile.username}`
      : null;

  const openNicknameEditor = () => {
    if (!activeDmPeerProfile) return;
    setNicknameDraft(activeDmPeerProfile.nickname ?? '');
    setNicknameError(null);
    setNicknameOpen(true);
  };

  const handleSaveNickname = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeConversation || !activeDmPeerProfile) return;
    setNicknameError(null);
    setSavingNickname(true);
    try {
      const saved = await updateConversationNickname({
        conversationId: activeConversation.id,
        targetUserId: activeDmPeerProfile.userId,
        nickname: nicknameDraft,
        updatedBy: viewerId,
      });
      const peerDisplayName =
        activeDmPeerProfile.profile.displayName &&
        activeDmPeerProfile.profile.displayName.toLowerCase() !== 'member'
          ? activeDmPeerProfile.profile.displayName
          : 'Direct Message';
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversation.id
            ? {
                ...c,
                title: saved || peerDisplayName,
                participants: c.participants.map((p) =>
                  p.userId === activeDmPeerProfile.userId ? { ...p, nickname: saved } : p,
                ),
              }
            : c,
        ),
      );
      setNicknameOpen(false);
    } catch (err) {
      setNicknameError(formatAuthError(err));
    } finally {
      setSavingNickname(false);
    }
  };

  useEffect(() => {
    if (!composeOpen || composeMode !== 'dm') {
      setCreatorResults([]);
      return;
    }
    const term = targetUsername.replace(/^@/, '').trim();
    if (term.length < 2) {
      setCreatorResults([]);
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      searchCreators(term, user?.id ?? null)
        .then((rows) => {
          if (active) setCreatorResults(rows);
        })
        .catch(() => {
          if (active) setCreatorResults([]);
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [composeOpen, composeMode, targetUsername, user?.id]);

  const markThreadRead = useCallback(
    (conversationId: string) => {
      if (!isConfigured || !user || conversationId.startsWith('preview-')) return;
      void markConversationRead(conversationId, user.id)
        .then(() => markConversationNotificationsRead(user.id, conversationId))
        .then(() => refreshNotifications())
        .catch(() => {
          // Read receipts are best-effort; never block the thread.
        });
    },
    [isConfigured, user, refreshNotifications],
  );

  useEffect(() => {
    setReplyingTo(null);
    setEditing(null);
    setNicknameOpen(false);
    setNicknameError(null);
    if (!selectedId) {
      setMessages([]);
      return;
    }

    let mounted = true;
    setLoadingThread(true);
    setThreadError(null);
    markThreadRead(selectedId);
    fetchConversationMessages(selectedId)
      .then((rows) => {
        if (mounted) setMessages(rows);
      })
      .catch((err) => {
        if (mounted) {
          setError(formatAuthError(err));
          setThreadError(formatAuthError(err));
        }
      })
      .finally(() => {
        if (mounted) setLoadingThread(false);
      });

    const unsubscribe = subscribeConversationMessages(
      selectedId,
      (incoming) => {
        setMessages((prev) =>
          prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming],
        );
        setConversations((prev) =>
          prev.map((c) =>
            c.id === incoming.conversationId
              ? {
                  ...c,
                  lastMessageText: formatMessagePreview(incoming.body),
                  lastMessageAt: incoming.createdAt,
                }
              : c,
          ),
        );
        markThreadRead(incoming.conversationId);
      },
      (event) => {
        setMessages((prev) => applyReactionChangeToMessages(prev, event));
      },
      (updated) => {
        setMessages((prev) => applyMessageUpdate(prev, updated));
      },
    );

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [selectedId, markThreadRead]);

  const sendMessagePayload = async (
    body: string,
    attachmentUrl?: string | null,
    attachmentKind?: MessageAttachmentKind | null,
  ) => {
    if (!activeConversation) return;

    const replyTarget = replyingTo;
    const replyPreview = replyTarget ? buildReplyPreview(replyTarget) : null;

    const senderSummary = {
      id: user?.id ?? 'preview-current-user',
      displayName: profile?.displayName || profile?.username || 'Jordan Cole',
      username: profile?.username || 'jordan_builds',
      avatarUrl: profile?.avatarUrl ?? null,
      primaryRole: profile?.primaryRole ?? 'learner',
    };

    const clearReply = () => {
      setReplyingTo((current) => (current?.id === replyTarget?.id ? null : current));
    };

    if (!isConfigured || !user) {
      const localMsg: DirectMessageItem = {
        id: `pm-local-${Date.now()}`,
        conversationId: activeConversation.id,
        senderId: senderSummary.id,
        sender: senderSummary,
        body,
        attachmentUrl: attachmentUrl ?? null,
        attachmentKind: attachmentKind ?? null,
        createdAt: new Date().toISOString(),
        replyTo: replyPreview,
        reactions: [],
      };
      setMessages((prev) => [...prev, localMsg]);
      recordPreviewMessage(localMsg);
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversation.id
            ? { ...c, lastMessageText: formatMessagePreview(body), lastMessageAt: localMsg.createdAt }
            : c,
        ),
      );
      clearReply();
      return;
    }

    setSending(true);
    try {
      const sent = await sendDirectMessage({
        conversationId: activeConversation.id,
        senderId: user.id,
        senderSummary,
        body,
        attachmentUrl: attachmentUrl ?? null,
        attachmentKind: attachmentKind ?? null,
        replyToMessageId: replyPreview?.id ?? null,
        replyTo: replyPreview,
      });
      setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversation.id
            ? { ...c, lastMessageText: formatMessagePreview(sent.body), lastMessageAt: sent.createdAt }
            : c,
        ),
      );
      clearReply();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSending(false);
    }
  };

  const handleToggleReaction = async (messageId: string, emoji: string) => {
    const target = messages.find((m) => m.id === messageId);
    if (!target) return;
    const hasReacted = (target.reactions ?? []).some(
      (r) => r.emoji === emoji && r.userIds.includes(viewerId),
    );

    setMessages((prev) => applyReactionToggle(prev, messageId, emoji, viewerId));

    if (!isConfigured || !user || activeConversation?.id.startsWith('preview-')) return;
    try {
      await toggleMessageReaction({
        messageId,
        userId: user.id,
        emoji,
        remove: hasReacted,
      });
    } catch (err) {
      setMessages((prev) => applyReactionToggle(prev, messageId, emoji, viewerId));
      setError(formatAuthError(err));
    }
  };

  const flashNotice = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice(null), 3000);
  };

  const handleSendVoice = async (blob: Blob, durationSec: number) => {
    const label = `Voice note · ${Math.floor(durationSec / 60)}:${String(durationSec % 60).padStart(2, '0')}`;
    if (!isConfigured || !user) {
      await sendMessagePayload(label, URL.createObjectURL(blob), 'audio');
      return;
    }
    setSending(true);
    try {
      const url = await uploadMessageAttachment(user.id, blob, 'audio');
      setSending(false);
      await sendMessagePayload(label, url, 'audio');
    } catch (err) {
      setSending(false);
      setError(formatAuthError(err));
    }
  };

  const handleSendMedia = async (file: File) => {
    const kind = messageKindForFile(file);
    if (!kind) {
      setError('Only photos, videos and audio files can be shared in messages.');
      return;
    }
    const label = mediaLabelForKind(kind);
    if (!isConfigured || !user) {
      await sendMessagePayload(label, URL.createObjectURL(file), kind);
      return;
    }
    setSending(true);
    try {
      const url = await uploadMessageAttachment(user.id, file, kind, file.name);
      setSending(false);
      await sendMessagePayload(label, url, kind);
    } catch (err) {
      setSending(false);
      setError(formatAuthError(err));
    }
  };

  const handleStartEdit = (target: DirectMessageItem) => {
    setReplyingTo(null);
    setEditing(target);
  };

  const handleSaveEdit = async (text: string) => {
    const target = editing;
    if (!target) return;
    const nextBody = withForwardedBody(target.body, text);
    setMessages((prev) => applyMessageEdit(prev, target.id, nextBody, new Date().toISOString()));
    setEditing(null);
    if (!isConfigured || !user || target.id.startsWith('pm-')) return;
    try {
      const editedAt = await editDirectMessage({ messageId: target.id, body: nextBody });
      setMessages((prev) => applyMessageEdit(prev, target.id, nextBody, editedAt));
    } catch (err) {
      setError(formatAuthError(err));
      const rows = activeConversation
        ? await fetchConversationMessages(activeConversation.id).catch(() => null)
        : null;
      if (rows) setMessages(rows);
    }
  };

  const handleDeleteMessage = async (target: DirectMessageItem) => {
    setMessages((prev) => applyMessageDelete(prev, target.id, new Date().toISOString()));
    if (editing?.id === target.id) setEditing(null);
    if (!isConfigured || !user || target.id.startsWith('pm-')) return;
    try {
      await deleteDirectMessage(target.id);
    } catch (err) {
      setError(formatAuthError(err));
      const rows = activeConversation
        ? await fetchConversationMessages(activeConversation.id).catch(() => null)
        : null;
      if (rows) setMessages(rows);
    }
  };

  const handleForward = async (targetConversationId: string) => {
    const source = forwardingMessage;
    if (!source) return;
    const body = buildForwardedBody(source.sender.displayName, source.body);
    const targetTitle =
      conversations.find((c) => c.id === targetConversationId)?.title ?? 'the conversation';

    setForwarding(true);
    try {
      if (!isConfigured || !user || source.id.startsWith('pm-')) {
        if (targetConversationId === activeConversation?.id) {
          const forwarded: DirectMessageItem = {
            ...source,
            id: `pm-local-forward-${Date.now()}`,
            conversationId: targetConversationId,
            senderId: viewerId,
            sender: {
              id: viewerId,
              displayName: profile?.displayName || profile?.username || 'Jordan Cole',
              username: profile?.username || 'jordan_builds',
              avatarUrl: profile?.avatarUrl ?? null,
              primaryRole: profile?.primaryRole ?? 'learner',
            },
            body,
            createdAt: new Date().toISOString(),
            editedAt: null,
            deletedAt: null,
            replyTo: null,
            reactions: [],
          };
          setMessages((prev) => [...prev, forwarded]);
          recordPreviewMessage(forwarded);
        }
        setForwardingMessage(null);
        flashNotice(`Forwarded to ${targetTitle}`);
        return;
      }

      const sent = await sendDirectMessage({
        conversationId: targetConversationId,
        senderId: user.id,
        senderSummary: {
          id: user.id,
          displayName: profile?.displayName || profile?.username || 'Member',
          username: profile?.username || 'member',
          avatarUrl: profile?.avatarUrl ?? null,
          primaryRole: profile?.primaryRole ?? 'learner',
        },
        body,
        attachmentUrl: source.attachmentUrl,
        attachmentKind: source.attachmentKind ?? null,
      });
      if (targetConversationId === activeConversation?.id) {
        setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
      }
      setForwardingMessage(null);
      flashNotice(`Forwarded to ${targetTitle}`);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setForwarding(false);
    }
  };

  const handleRespondRequest = async (
    conv: ConversationSummary,
    decision: 'accepted' | 'declined',
  ) => {
    if (decision === 'accepted') {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conv.id ? { ...c, viewerRequestStatus: 'accepted' } : c,
        ),
      );
      setFolder(conv.type === 'group' ? 'groups' : 'direct');
      setSelectedId(conv.id);
      setMobileView('thread');
    } else {
      setConversations((prev) => prev.filter((c) => c.id !== conv.id));
      if (selectedId === conv.id) {
        setSelectedId(null);
        setMobileView('list');
      }
    }

    if (isConfigured && user) {
      try {
        await respondToMessageRequest(conv.id, user.id, decision);
      } catch (err) {
        setError(formatAuthError(err));
        void loadInbox();
      }
    }
  };

  const handleToggleMute = async (conv: ConversationSummary) => {
    const nextMuted = !conv.viewerIsMuted;
    setConversations((prev) =>
      prev.map((c) => (c.id === conv.id ? { ...c, viewerIsMuted: nextMuted } : c)),
    );
    if (isConfigured && user) {
      try {
        await updateGroupConversationSettings(conv.id, user.id, {
          isMuted: nextMuted,
        });
      } catch (err) {
        setError(formatAuthError(err));
      }
    }
  };

  const handleComposeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setComposeError(null);

    if (composeMode === 'dm') {
      const clean = targetUsername.replace(/^@/, '').trim();
      if (clean.length < 2) {
        setComposeError('Enter the username of the member you want to message.');
        return;
      }

      if (!isConfigured || !user) {
        const localConvId = `preview-dm-${Date.now()}`;
        const newConv: ConversationSummary = {
          id: localConvId,
          type: 'dm',
          title: `@${clean}`,
          subtitle: 'Direct message',
          avatarUrl: null,
          pinnedNotice: null,
          requireInviteApproval: true,
          createdBy: 'preview-current-user',
          createdAt: new Date().toISOString(),
          viewerRequestStatus: 'accepted',
          viewerIsMuted: false,
          lastMessageText: initialDmBody.trim() || 'Started conversation',
          lastMessageAt: new Date().toISOString(),
          membersCount: 2,
          participants: [],
        };
        recordPreviewConversation(newConv);
        setConversations((prev) => [newConv, ...prev]);
        setFolder('direct');
        setSelectedId(localConvId);
        setMobileView('thread');
        setComposeOpen(false);
        setTargetUsername('');
        setInitialDmBody('');
        return;
      }

      setSubmittingCompose(true);
      try {
        const res = await startDirectConversation({
          initiatorId: user.id,
          targetUsername: clean,
          initialMessage: initialDmBody,
        });
        setComposeOpen(false);
        setTargetUsername('');
        setInitialDmBody('');
        await loadInbox();
        setFolder('direct');
        setSelectedId(res.conversationId);
        setMobileView('thread');
      } catch (err) {
        setComposeError(formatAuthError(err));
      } finally {
        setSubmittingCompose(false);
      }
      return;
    }

    const parsedGroup = createGroupSchema.safeParse({
      title: groupTitle,
      requireInviteApproval: requireApproval,
    });
    if (!parsedGroup.success) {
      setComposeError(parsedGroup.error.issues[0]?.message || 'Enter a valid group name.');
      return;
    }

    if (!isConfigured || !user) {
      const localGroupId = `preview-group-${Date.now()}`;
      const newGroup: ConversationSummary = {
        id: localGroupId,
        type: 'group',
        title: parsedGroup.data.title,
        subtitle: '1 member · Active now',
        avatarUrl: null,
        pinnedNotice: 'Welcome to the group chat workspace!',
        requireInviteApproval: parsedGroup.data.requireInviteApproval,
        createdBy: 'preview-current-user',
        createdAt: new Date().toISOString(),
        viewerRequestStatus: 'accepted',
        viewerIsMuted: false,
        lastMessageText: 'Group created',
        lastMessageAt: new Date().toISOString(),
        membersCount: 1,
        participants: [],
      };
      recordPreviewConversation(newGroup);
      setConversations((prev) => [newGroup, ...prev]);
      setComposeOpen(false);
      setGroupTitle('');
      navigate(`/chats/${localGroupId}`);
      return;
    }

    setSubmittingCompose(true);
    try {
      const res = await createGroupConversation({
        creatorId: user.id,
        title: parsedGroup.data.title,
        requireInviteApproval: parsedGroup.data.requireInviteApproval,
      });
      setComposeOpen(false);
      setGroupTitle('');
      navigate(`/chats/${res.conversationId}`);
    } catch (err) {
      setComposeError(formatAuthError(err));
    } finally {
      setSubmittingCompose(false);
    }
  };

  return (
    <AppShell title="Chats">
      <div className="max-w-6xl flex flex-col gap-gutter-md">
        {error && <ErrorBanner title="Messages notice" message={error} onRetry={loadInbox} />}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-start">
          {/* Left Thread List */}
          <Card
            surface="low"
            padding="md"
            className={`lg:col-span-5 flex-col gap-gutter-md ${
              mobileView === 'thread' ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div className="flex flex-col gap-gutter-sm">
              <Input
                icon="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search threads..."
                aria-label="Search conversations"
              />

              <Tabs
                variant="segmented"
                activeId={folder}
                onChange={(id) => {
                  const next = id as InboxFolder;
                  setFolder(next);
                  const nextParams = new URLSearchParams(searchParams);
                  if (next === 'direct') nextParams.delete('tab');
                  else nextParams.set('tab', next);
                  setSearchParams(nextParams, { replace: true });
                  const candidate =
                    next === 'direct'
                      ? directThreads[0]
                      : next === 'groups'
                        ? groupThreads[0]
                        : requestThreads[0];
                  if (candidate) setSelectedId(candidate.id);
                }}
                items={[
                  { id: 'direct', label: 'Direct', count: directThreads.length },
                  { id: 'groups', label: 'Groups', count: groupThreads.length },
                  { id: 'requests', label: 'Requests', count: requestThreads.length },
                ]}
              />
            </div>

            {loadingInbox ? (
              <LoadingSkeleton rows={4} />
            ) : filteredFolderThreads.length === 0 ? (
              <EmptyState
                icon={folder === 'requests' ? 'mark_chat_unread' : 'chat_bubble_outline'}
                title={
                  folder === 'requests'
                    ? 'No pending message requests'
                    : folder === 'groups'
                      ? 'No group chats yet'
                      : 'No direct threads yet'
                }
                description={
                  folder === 'requests'
                    ? 'Youth Safeguard protection screens new message requests before allowing replies.'
                    : 'Start a direct thread with any member or launch a team group chat.'
                }
                action={
                  folder !== 'requests' ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setComposeMode(folder === 'groups' ? 'group' : 'dm');
                        setComposeOpen(true);
                      }}
                    >
                      {folder === 'groups' ? 'Create group' : 'New message'}
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="flex flex-col gap-1">
                {filteredFolderThreads.map((conv) => {
                  const active = conv.id === selectedId;
                  return (
                    <div
                      key={conv.id}
                      onClick={() => {
                        setSelectedId(conv.id);
                        setMobileView('thread');
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedId(conv.id);
                          setMobileView('thread');
                        }
                      }}
                      className={`p-3 rounded-xl border cursor-pointer transition-all flex flex-col gap-gutter-xs ${
                        active
                          ? 'bg-light-secondary-container/50 dark:bg-dark-surface-container-high border-light-primary/40 dark:border-dark-primary/40 shadow-xs'
                          : 'bg-transparent border-transparent hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                      }`}
                    >
                      <div className="flex items-start gap-gutter-sm">
                        {conv.type === 'group' ? (
                          <div className="w-9 h-9 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center shrink-0">
                            <MaterialIcon name="groups" size="md" />
                          </div>
                        ) : (
                          <Avatar src={conv.avatarUrl} name={conv.title} size="md" />
                        )}

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-gutter-xs">
                            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                              {conv.title}
                            </span>
                            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                              {formatClockTime(conv.lastMessageAt)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-gutter-xs">
                            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                              {formatMessagePreview(conv.lastMessageText)}
                            </p>
                            {conv.viewerIsMuted && (
                              <MaterialIcon
                                name="notifications_off"
                                size="sm"
                                className="text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
                              />
                            )}
                          </div>
                        </div>
                      </div>

                      {conv.viewerRequestStatus === 'pending' && (
                        <div className="flex items-center justify-end gap-gutter-xs pt-1">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleRespondRequest(conv, 'declined');
                            }}
                          >
                            Decline
                          </Button>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleRespondRequest(conv, 'accepted');
                            }}
                          >
                            Accept
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Right Conversation Thread */}
          <Card
            surface="low"
            padding="none"
            className={`lg:col-span-7 flex-col min-h-[380px] lg:min-h-[540px] overflow-hidden ${
              mobileView === 'list' ? 'hidden lg:flex' : 'flex'
            }`}
          >
            {!activeConversation ? (
              <div className="flex-1 flex items-center justify-center p-gutter-xl text-center">
                <div className="flex flex-col items-center gap-gutter-sm max-w-sm">
                  <MaterialIcon
                    name="forum"
                    size="xl"
                    className="text-light-primary dark:text-dark-primary"
                  />
                  <h3 className="font-title text-title-md">Select a conversation</h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Pick a direct message, team group chat, or pending request on the left.
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="lg:hidden mt-2"
                    onClick={() => setMobileView('list')}
                  >
                    Back to threads
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="px-gutter-md sm:px-gutter-lg py-gutter-sm sm:py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-xs sm:gap-gutter-sm min-w-0">
                    <Button
                      type="button"
                      variant="icon"
                      size="sm"
                      onClick={() => setMobileView('list')}
                      aria-label="Back to threads"
                      className="lg:hidden shrink-0"
                    >
                      <MaterialIcon name="arrow_back" size="md" />
                    </Button>
                    {activeConversation.type === 'group' ? (
                      <div className="w-9 h-9 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center shrink-0">
                        <MaterialIcon name="groups" size="md" />
                      </div>
                    ) : headerProfilePath ? (
                      <Link
                        to={headerProfilePath}
                        aria-label={`View ${activeConversation.title}'s profile`}
                        className="shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60"
                      >
                        <Avatar
                          src={activeConversation.avatarUrl}
                          name={activeConversation.title}
                          size="md"
                        />
                      </Link>
                    ) : (
                      <Avatar
                        src={activeConversation.avatarUrl}
                        name={activeConversation.title}
                        size="md"
                      />
                    )}
                    <div className="flex flex-col min-w-0">
                      {headerProfilePath ? (
                        <Link
                          to={headerProfilePath}
                          className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate hover:underline"
                        >
                          {activeConversation.title}
                        </Link>
                      ) : (
                        <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                          {activeConversation.title}
                        </span>
                      )}
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {activeConversation.subtitle}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-gutter-xs shrink-0">
                    {activeConversation.type === 'dm' && activeDmPeerProfile && (
                      <Button
                        type="button"
                        variant="icon"
                        size="sm"
                        aria-label="Edit nickname"
                        title="Edit nickname"
                        onClick={openNicknameEditor}
                      >
                        <MaterialIcon name="edit" size="md" />
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="icon"
                      size="sm"
                      aria-label="Shared media and files"
                      aria-expanded={mediaPanelOpen}
                      onClick={() => setMediaPanelOpen((open) => !open)}
                    >
                      <MaterialIcon name="perm_media" size="md" />
                    </Button>
                    <ChatAppearanceMenu
                      theme={appearance.theme}
                      wallpaper={appearance.wallpaper}
                      onSelectTheme={appearance.setTheme}
                      onSelectWallpaper={appearance.setWallpaper}
                    />
                    {activeConversation.type === 'group' && (
                      <Link to={`/chats/${activeConversation.id}`}>
                        <Button variant="secondary" size="sm">
                          <MaterialIcon name="open_in_new" size="sm" />
                          <span className="hidden sm:inline">Group view</span>
                        </Button>
                      </Link>
                    )}
                    <Button
                      type="button"
                      variant="icon"
                      size="sm"
                      aria-label={
                        activeConversation.viewerIsMuted
                          ? 'Unmute conversation'
                          : 'Mute conversation'
                      }
                      onClick={() => void handleToggleMute(activeConversation)}
                    >
                      <MaterialIcon
                        name={
                          activeConversation.viewerIsMuted
                            ? 'notifications_off'
                            : 'notifications_active'
                        }
                        size="md"
                      />
                    </Button>
                  </div>
                </div>

                {mediaPanelOpen && (
                  <div className="px-gutter-md sm:px-gutter-lg py-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                        Shared media &amp; files
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {sharedMedia.length} {sharedMedia.length === 1 ? 'item' : 'items'}
                      </span>
                    </div>

                    {sharedMedia.length === 0 ? (
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        No photos, videos or audio clips shared in this conversation yet.
                      </p>
                    ) : (
                      <div className="flex items-stretch gap-gutter-sm overflow-x-auto no-scrollbar pb-1">
                        {sharedMedia.map((msg) => (
                          <a
                            key={msg.id}
                            href={msg.attachmentUrl ?? '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shrink-0 w-28 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low overflow-hidden flex flex-col"
                          >
                            {msg.attachmentKind === 'image' ? (
                              <img
                                src={msg.attachmentUrl ?? ''}
                                alt="Shared media"
                                referrerPolicy="no-referrer"
                                className="w-full h-20 object-cover"
                              />
                            ) : (
                              <span className="w-full h-20 flex items-center justify-center text-light-primary dark:text-dark-primary">
                                <MaterialIcon
                                  name={msg.attachmentKind === 'video' ? 'videocam' : 'graphic_eq'}
                                  size="lg"
                                />
                              </span>
                            )}
                            <span className="px-2 py-1 font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                              {mediaLabelForKind(msg.attachmentKind ?? 'video')}
                            </span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div
                  className="flex-1 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-sm overflow-y-auto max-h-[52dvh] lg:max-h-[420px]"
                  style={appearance.wallpaper.style}
                >
                  {loadingThread ? (
                    <LoadingSkeleton rows={3} />
                  ) : messages.length === 0 ? (
                    <p
                      className={`font-body text-body-sm ${
                        threadError
                          ? 'text-light-error dark:text-dark-error'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {threadError
                        ? `This conversation's messages could not be loaded: ${threadError}`
                        : 'No messages yet. Say hello below.'}
                    </p>
                  ) : (
                    messages.map((msg) => (
                      <MessageBubble
                        key={msg.id}
                        msg={msg}
                        isSelf={msg.senderId === viewerId}
                        theme={appearance.theme}
                        showSenderName={activeConversation.type === 'group'}
                        viewerId={viewerId}
                        onToggleReaction={(id, emoji) => void handleToggleReaction(id, emoji)}
                        onReply={(target) => setReplyingTo(target)}
                        onEdit={handleStartEdit}
                        onDelete={(target) => void handleDeleteMessage(target)}
                        onForward={(target) => setForwardingMessage(target)}
                      />
                    ))
                  )}
                </div>

                {(() => {
                  const activeDmPeer =
                    activeConversation.type === 'dm'
                      ? activeConversation.participants.find((p) => p.userId !== viewerId) ?? null
                      : null;
                  const dmDeclinedByPeer =
                    isConfigured &&
                    activeConversation.type === 'dm' &&
                    activeConversation.viewerRequestStatus === 'accepted' &&
                    activeDmPeer?.requestStatus === 'declined';
                  const dmAwaitingAcceptance =
                    isConfigured &&
                    activeConversation.type === 'dm' &&
                    activeConversation.viewerRequestStatus === 'accepted' &&
                    activeDmPeer?.requestStatus === 'pending';

                  if (activeConversation.viewerRequestStatus === 'pending') {
                    return (
                      <div className="p-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                            Accept message request to reply
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Accept the request to start chatting with this member.
                          </span>
                        </div>
                        <div className="flex items-center gap-gutter-xs">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => void handleRespondRequest(activeConversation, 'declined')}
                          >
                            Decline
                          </Button>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            onClick={() => void handleRespondRequest(activeConversation, 'accepted')}
                          >
                            Accept request
                          </Button>
                        </div>
                      </div>
                    );
                  }

                  if (dmDeclinedByPeer) {
                    return (
                      <div className="p-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container flex flex-col gap-0.5">
                        <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                          Message request declined
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          This member declined your direct message request.
                        </span>
                      </div>
                    );
                  }

                  if (dmAwaitingAcceptance) {
                    return (
                      <div className="p-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container flex flex-col gap-0.5">
                        <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                          Waiting for recipient approval
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Wait for the recipient to accept your message request before sending additional messages.
                        </span>
                      </div>
                    );
                  }

                  return (
                    <>
                      {notice && (
                        <p
                          role="status"
                          className="px-gutter-md py-1.5 font-body text-body-sm text-light-primary dark:text-dark-primary border-t border-light-outline-variant dark:border-dark-outline-variant"
                        >
                          {notice}
                        </p>
                      )}
                      <ChatComposer
                        placeholder={`Message ${activeConversation.title}...`}
                        sending={sending}
                        replyingTo={
                          replyingTo
                            ? {
                                senderName: replyingTo.sender.displayName,
                                preview: formatMessagePreview(replyingTo.body),
                              }
                            : null
                        }
                        onCancelReply={() => setReplyingTo(null)}
                        editing={
                          editing ? { id: editing.id, body: messageEditableText(editing) } : null
                        }
                        onCancelEdit={() => setEditing(null)}
                        onSaveEdit={handleSaveEdit}
                        onSendText={(text) => sendMessagePayload(text)}
                        onSendVoice={handleSendVoice}
                        onSendMedia={handleSendMedia}
                      />
                    </>
                  );
                })()}
              </>
            )}
          </Card>
        </div>
      </div>

      {/* Floating new-chat action — replaces the old navbar button */}
      <button
        type="button"
        onClick={() => {
          setComposeError(null);
          setComposeOpen(true);
        }}
        aria-label="Start a new chat"
        title="Start a new chat"
        className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-40 inline-flex items-center justify-center w-14 h-14 rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container shadow-[0_14px_30px_-12px_rgba(37,99,235,0.85)] cursor-pointer transition-transform duration-state-change ease-state-change hover:brightness-110 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60"
      >
        <MaterialIcon name="add" size="md" />
      </button>

      {/* New Message / Group Modal */}
      <Modal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="Start a conversation"
      >
        <div className="flex flex-col gap-gutter-md">
          <Tabs
            variant="segmented"
            activeId={composeMode}
            onChange={(id) => {
              setComposeMode(id as ComposeMode);
              setComposeError(null);
            }}
            items={[
              { id: 'dm', label: 'Direct message', icon: 'person' },
              { id: 'group', label: 'New group chat', icon: 'groups' },
            ]}
          />

          {composeError && <ErrorBanner title="Could not start chat" message={composeError} />}

          {composeMode === 'dm' ? (
            <form onSubmit={handleComposeSubmit} className="flex flex-col gap-gutter-md" noValidate>
              <div className="p-gutter-sm rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-start gap-gutter-xs">
                <MaterialIcon
                  name="verified_user"
                  size="md"
                  className="text-light-primary dark:text-dark-primary shrink-0 mt-0.5"
                />
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="font-label text-label-md">Open direct messaging</span>
                    <Badge variant="success">Open</Badge>
                  </div>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Any member can message you and you can message them, whether or not you follow each other. Blocks and paused DMs still apply.
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <Input
                  label="Recipient username or name"
                  icon="search"
                  value={targetUsername}
                  onChange={(e) => setTargetUsername(e.target.value)}
                  placeholder="Search by name or @username"
                  required
                />
                {creatorResults.length > 0 && (
                  <div
                    role="listbox"
                    aria-label="Matching people and creators"
                    className="flex flex-col gap-0.5 p-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container"
                  >
                    {creatorResults.slice(0, 5).map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        role="option"
                        aria-selected={targetUsername === person.username}
                        onClick={() => {
                          setTargetUsername(person.username);
                          setCreatorResults([]);
                        }}
                        className="flex items-center gap-gutter-xs px-2 py-1.5 rounded-md text-left hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high cursor-pointer"
                      >
                        <Avatar src={person.avatarUrl} name={person.displayName} size="sm" />
                        <span className="flex flex-col min-w-0">
                          <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {person.displayName}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                            @{person.username} · {person.subtitle}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <Textarea
                label="First message"
                rows={3}
                value={initialDmBody}
                onChange={(e) => setInitialDmBody(e.target.value)}
                placeholder="Write a polite greeting or project question..."
              />

              <div className="flex justify-end gap-gutter-sm">
                <Button type="button" variant="ghost" onClick={() => setComposeOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={submittingCompose}>
                  {submittingCompose ? 'Starting...' : 'Send message'}
                </Button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleComposeSubmit} className="flex flex-col gap-gutter-md" noValidate>
              <Input
                label="Group name"
                value={groupTitle}
                onChange={(e) => setGroupTitle(e.target.value)}
                placeholder="e.g., Robotics Capstone Team"
                required
              />

              <label className="min-h-[44px] flex items-center gap-gutter-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireApproval}
                  onChange={(e) => setRequireApproval(e.target.checked)}
                  className="w-4 h-4 shrink-0 accent-light-primary dark:accent-dark-primary"
                />
                <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                  Require admin approval for new member invites
                </span>
              </label>

              <div className="flex justify-end gap-gutter-sm">
                <Button type="button" variant="ghost" onClick={() => setComposeOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={submittingCompose}>
                  {submittingCompose ? 'Creating...' : 'Create group'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </Modal>

      {/* Personalized nickname editor for the other person in a DM */}
      <Modal
        open={nicknameOpen}
        onClose={() => setNicknameOpen(false)}
        title="Edit nickname"
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleSaveNickname} className="flex flex-col gap-gutter-md" noValidate>
          {nicknameError && <ErrorBanner title="Could not save nickname" message={nicknameError} />}
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Give{' '}
            <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">
              {activeDmPeerProfile?.profile.displayName || 'this person'}
            </span>{' '}
            a personal nickname for this chat. Either of you can edit it.
          </p>
          <Input
            label="Nickname"
            value={nicknameDraft}
            onChange={(e) => setNicknameDraft(e.target.value)}
            maxLength={40}
            placeholder="e.g. Robo Buddy"
            autoFocus
          />
          <div className="flex items-center justify-end gap-gutter-sm">
            <Button type="button" variant="ghost" size="sm" onClick={() => setNicknameOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={savingNickname}>
              {savingNickname ? 'Saving...' : 'Save nickname'}
            </Button>
          </div>
        </form>
      </Modal>

      <ForwardMessageModal
        open={Boolean(forwardingMessage)}
        onClose={() => setForwardingMessage(null)}
        conversations={conversations}
        message={forwardingMessage}
        forwarding={forwarding}
        onForward={(conversationId) => void handleForward(conversationId)}
      />
    </AppShell>
  );
}
