import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  MaterialIcon,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { useNotificationCenter } from '../../../contexts/NotificationCenterContext';
import {
  markConversationNotificationsRead,
  markConversationRead,
} from '../../../services/notificationsService';
import {
  applyOptimisticGroupApproval,
  applyOptimisticGroupMuted,
  executeWithRollback,
} from '../../../lib/optimistic';
import { formatAuthError } from '../../../services/authService';
import {
  deleteDirectMessage,
  editDirectMessage,
  fetchConversationMessages,
  fetchConversationsInbox,
  sendDirectMessage,
  subscribeConversationMessages,
  toggleMessageReaction,
  updateGroupConversationSettings,
  uploadMessageAttachment,
} from '../../../services/messagesService';
import type {
  ConversationSummary,
  DirectMessageItem,
  MessageAttachmentKind,
} from '../../../types/domain';
import { useChatAppearance } from '../chatAppearance';
import { ChatAppearanceMenu } from '../components/ChatAppearanceMenu';
import { ChatComposer } from '../components/ChatComposer';
import { ForwardMessageModal } from '../components/ForwardMessageModal';
import {
  MessageBubble,
  buildForwardedBody,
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

export function MessagesGroupPage() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const { user, profile, isConfigured } = useAuth();
  const { refresh: refreshNotifications } = useNotificationCenter();

  const [conversation, setConversation] = useState<ConversationSummary | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [messages, setMessages] = useState<DirectMessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [replyingTo, setReplyingTo] = useState<DirectMessageItem | null>(null);
  const [editing, setEditing] = useState<DirectMessageItem | null>(null);
  const [forwardingMessage, setForwardingMessage] = useState<DirectMessageItem | null>(null);
  const [forwarding, setForwarding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const viewerId = user?.id ?? profile?.id ?? 'preview-current-user';

  const markGroupRead = useCallback(() => {
    if (!conversationId || !isConfigured || !user || conversationId.startsWith('preview-')) {
      return;
    }
    void markConversationRead(conversationId, user.id)
      .then(() => markConversationNotificationsRead(user.id, conversationId))
      .then(() => refreshNotifications())
      .catch(() => {
        // Read receipts are best-effort; never block the group stream.
      });
  }, [conversationId, isConfigured, user, refreshNotifications]);

  const loadGroup = useCallback(async () => {
    if (!conversationId) return;
    setLoading(true);
    setError(null);
    try {
      const [inboxRes, msgRes] = await Promise.all([
        fetchConversationsInbox(user?.id ?? null),
        fetchConversationMessages(conversationId),
      ]);
      const match =
        inboxRes.conversations.find((c) => c.id === conversationId && c.type === 'group') ??
        inboxRes.conversations.find((c) => c.type === 'group') ??
        null;
      setConversation(match);
      setConversations(inboxRes.conversations);
      setMessages(msgRes);
      markGroupRead();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [conversationId, user?.id, markGroupRead]);

  useEffect(() => {
    void loadGroup();
  }, [loadGroup]);

  useEffect(() => {
    setReplyingTo(null);
    setEditing(null);
  }, [conversationId]);

  useEffect(() => {
    if (!conversationId) return;
    const unsubscribe = subscribeConversationMessages(
      conversationId,
      (incoming) => {
        setMessages((prev) =>
          prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming],
        );
        markGroupRead();
      },
      (event) => {
        setMessages((prev) => applyReactionChangeToMessages(prev, event));
      },
      (updated) => {
        setMessages((prev) => applyMessageUpdate(prev, updated));
      },
    );
    return unsubscribe;
  }, [conversationId, markGroupRead]);

  const appearance = useChatAppearance(conversationId ?? null);

  const sendMessagePayload = async (
    body: string,
    attachmentUrl?: string | null,
    attachmentKind?: MessageAttachmentKind | null,
  ) => {
    if (!conversationId || !conversation) return;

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
      setMessages((prev) => [
        ...prev,
        {
          id: `pm-group-${Date.now()}`,
          conversationId,
          senderId: senderSummary.id,
          sender: senderSummary,
          body,
          attachmentUrl: attachmentUrl ?? null,
          attachmentKind: attachmentKind ?? null,
          createdAt: new Date().toISOString(),
          replyTo: replyPreview,
          reactions: [],
        },
      ]);
      clearReply();
      return;
    }

    setSending(true);
    try {
      const sent = await sendDirectMessage({
        conversationId,
        senderId: user.id,
        senderSummary,
        body,
        attachmentUrl: attachmentUrl ?? null,
        attachmentKind: attachmentKind ?? null,
        replyToMessageId: replyPreview?.id ?? null,
        replyTo: replyPreview,
      });
      setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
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

    if (!isConfigured || !user || conversationId?.startsWith('preview-')) return;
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

  const handleSendSticker = async (emoji: string) => {
    await sendMessagePayload(`[[sticker:${emoji}]]`);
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
    if (!target || !conversationId) return;
    const nextBody = withForwardedBody(target.body, text);
    setMessages((prev) => applyMessageEdit(prev, target.id, nextBody, new Date().toISOString()));
    setEditing(null);
    if (!isConfigured || !user || target.id.startsWith('pm-')) return;
    try {
      const editedAt = await editDirectMessage({ messageId: target.id, body: nextBody });
      setMessages((prev) => applyMessageEdit(prev, target.id, nextBody, editedAt));
    } catch (err) {
      setError(formatAuthError(err));
      const rows = await fetchConversationMessages(conversationId).catch(() => null);
      if (rows) setMessages(rows);
    }
  };

  const handleDeleteMessage = async (target: DirectMessageItem) => {
    setMessages((prev) => applyMessageDelete(prev, target.id, new Date().toISOString()));
    if (editing?.id === target.id) setEditing(null);
    if (!isConfigured || !user || target.id.startsWith('pm-') || !conversationId) return;
    try {
      await deleteDirectMessage(target.id);
    } catch (err) {
      setError(formatAuthError(err));
      const rows = await fetchConversationMessages(conversationId).catch(() => null);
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
        if (targetConversationId === conversationId) {
          setMessages((prev) => [
            ...prev,
            {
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
            },
          ]);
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
      if (targetConversationId === conversationId) {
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

  const handleToggleMuted = async () => {
    if (!conversation) return;
    const prevConversation = conversation;
    const nextMuted = !conversation.viewerIsMuted;
    setError(null);
    await executeWithRollback({
      snapshot: prevConversation,
      optimisticValue: applyOptimisticGroupMuted(prevConversation, nextMuted),
      applyState: setConversation,
      commit: async () => {
        if (isConfigured && user) {
          await updateGroupConversationSettings(prevConversation.id, user.id, {
            isMuted: nextMuted,
          });
        }
      },
      onError: (err) => {
        setError(formatAuthError(err));
      },
    });
  };

  const handleToggleApproval = async () => {
    if (!conversation || conversation.type !== 'group' || !isGroupAdmin) return;
    const prevConversation = conversation;
    const nextApproval = !conversation.requireInviteApproval;
    setError(null);
    await executeWithRollback({
      snapshot: prevConversation,
      optimisticValue: applyOptimisticGroupApproval(prevConversation, nextApproval),
      applyState: setConversation,
      commit: async () => {
        if (isConfigured && user) {
          await updateGroupConversationSettings(prevConversation.id, user.id, {
            requireInviteApproval: nextApproval,
          });
        }
      },
      onError: (err) => {
        setError(formatAuthError(err));
      },
    });
  };

  const isGroupAdmin =
    !isConfigured ||
    Boolean(
      conversation &&
        conversation.type === 'group' &&
        (conversation.createdBy === viewerId ||
          conversation.participants.some((p) => p.userId === viewerId && p.role === 'admin')),
    );

  return (
    <AppShell title={conversation?.title || 'Group Chat'}>
      <div className="max-w-6xl flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between gap-gutter-sm">
          <Link
            to="/messages"
            className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
          >
            <MaterialIcon name="arrow_back" size="md" />
            <span>Back to Messages</span>
          </Link>
        </div>

        {error && <ErrorBanner title="Group chat notice" message={error} onRetry={loadGroup} />}

        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : !conversation ? (
          <EmptyState
            icon="groups"
            title="Group chat not found"
            description="You may not be a participant in this group workspace."
            action={
              <Link to="/messages">
                <Button variant="primary">Return to Messages</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
            {/* Group Stream */}
            <div className="lg:col-span-8 flex flex-col gap-gutter-md">
              {conversation.pinnedNotice && (
                <Card
                  surface="base"
                  padding="md"
                  className="flex flex-wrap items-center justify-between gap-gutter-sm"
                >
                  <div className="flex items-center gap-gutter-sm min-w-0">
                    <MaterialIcon
                      name="push_pin"
                      size="md"
                      className="text-light-primary dark:text-dark-primary shrink-0"
                    />
                    <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface break-words">
                      {conversation.pinnedNotice}
                    </span>
                  </div>
                  <Badge variant="neutral">Pinned</Badge>
                </Card>
              )}

              <Card
                surface="low"
                padding="none"
                className="flex flex-col min-h-[360px] lg:min-h-[500px] overflow-hidden"
              >
                <div className="px-gutter-md sm:px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-gutter-sm">
                  <div className="flex flex-col min-w-0">
                    <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface truncate">
                      {conversation.title}
                    </h2>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {conversation.membersCount} members
                    </span>
                  </div>
                  <ChatAppearanceMenu
                    theme={appearance.theme}
                    wallpaper={appearance.wallpaper}
                    onSelectTheme={appearance.setTheme}
                    onSelectWallpaper={appearance.setWallpaper}
                  />
                </div>

                <div
                  className="flex-1 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-sm overflow-y-auto max-h-[50dvh] lg:max-h-[420px]"
                  style={appearance.wallpaper.style}
                >
                  {messages.length === 0 ? (
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      No messages in this group yet. Share an update with your team!
                    </p>
                  ) : (
                    messages.map((msg) => (
                      <MessageBubble
                        key={msg.id}
                        msg={msg}
                        isSelf={msg.senderId === viewerId}
                        theme={appearance.theme}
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

                {notice && (
                  <p
                    role="status"
                    className="px-gutter-md py-1.5 font-body text-body-sm text-light-primary dark:text-dark-primary border-t border-light-outline-variant dark:border-dark-outline-variant"
                  >
                    {notice}
                  </p>
                )}

                <ChatComposer
                  placeholder={`Message ${conversation.title}...`}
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
                  onSendSticker={handleSendSticker}
                  onSendVoice={handleSendVoice}
                  onSendMedia={handleSendMedia}
                />
              </Card>
            </div>

            {/* Right Panel: Settings & Members */}
            <aside className="lg:col-span-4 flex flex-col gap-gutter-md">
              <Card surface="low" padding="lg" className="flex flex-col gap-gutter-sm">
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Group settings
                </h3>

                <label className="min-h-[44px] flex items-center justify-between gap-gutter-sm py-1.5 cursor-pointer">
                  <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Mute group alerts
                  </span>
                  <input
                    type="checkbox"
                    checked={conversation.viewerIsMuted}
                    onChange={() => void handleToggleMuted()}
                    className="w-4 h-4 shrink-0 accent-light-primary dark:accent-dark-primary"
                  />
                </label>

                <label
                  className={`min-h-[44px] flex items-center justify-between gap-gutter-sm py-1.5 ${
                    isGroupAdmin ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'
                  }`}
                >
                  <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Admin approval for invites
                  </span>
                  <input
                    type="checkbox"
                    checked={conversation.requireInviteApproval}
                    disabled={!isGroupAdmin}
                    onChange={() => void handleToggleApproval()}
                    className="w-4 h-4 shrink-0 accent-light-primary dark:accent-dark-primary"
                  />
                </label>
              </Card>

              <Card surface="low" padding="lg" className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between">
                  <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Members
                  </h3>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {conversation.participants.length}
                  </span>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  {conversation.participants.map((member) => (
                    <div
                      key={member.userId}
                      className="flex items-center justify-between gap-gutter-sm py-1.5"
                    >
                      <Link
                        to={`/profile/${member.profile.username}`}
                        className="flex items-center gap-gutter-xs min-w-0 group"
                      >
                        <Avatar
                          src={member.profile.avatarUrl}
                          name={member.profile.displayName}
                          size="sm"
                        />
                        <div className="flex flex-col min-w-0">
                          <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate group-hover:underline">
                            {member.profile.displayName}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                            @{member.profile.username}
                          </span>
                        </div>
                      </Link>
                      <Badge variant={member.role === 'admin' ? 'success' : 'neutral'}>
                        {member.role === 'admin' ? 'Admin' : 'Member'}
                      </Badge>
                    </div>
                  ))}
                </div>
              </Card>
            </aside>
          </div>
        )}
      </div>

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
