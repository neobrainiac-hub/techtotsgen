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
  fetchConversationMessages,
  fetchConversationsInbox,
  sendDirectMessage,
  subscribeConversationMessages,
  toggleMessageReaction,
  updateGroupConversationSettings,
  uploadVoiceNote,
} from '../../../services/messagesService';
import type { ConversationSummary, DirectMessageItem } from '../../../types/domain';
import { useChatAppearance } from '../chatAppearance';
import { ChatAppearanceMenu } from '../components/ChatAppearanceMenu';
import { ChatComposer } from '../components/ChatComposer';
import { MessageBubble, formatMessagePreview } from '../components/MessageBubble';
import {
  applyReactionChangeToMessages,
  applyReactionToggle,
  buildReplyPreview,
} from '../messageInteractions';

export function MessagesGroupPage() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const { user, profile, isConfigured } = useAuth();
  const { refresh: refreshNotifications } = useNotificationCenter();

  const [conversation, setConversation] = useState<ConversationSummary | null>(null);
  const [messages, setMessages] = useState<DirectMessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [replyingTo, setReplyingTo] = useState<DirectMessageItem | null>(null);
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
    );
    return unsubscribe;
  }, [conversationId, markGroupRead]);

  const appearance = useChatAppearance(conversationId ?? null);

  const sendMessagePayload = async (body: string, attachmentUrl?: string | null) => {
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

  const handleSendVoice = async (blob: Blob, durationSec: number) => {
    const label = `Voice note · ${Math.floor(durationSec / 60)}:${String(durationSec % 60).padStart(2, '0')}`;
    if (!isConfigured || !user) {
      await sendMessagePayload(label, URL.createObjectURL(blob));
      return;
    }
    setSending(true);
    try {
      const url = await uploadVoiceNote(user.id, blob);
      setSending(false);
      await sendMessagePayload(label, url);
    } catch (err) {
      setSending(false);
      setError(formatAuthError(err));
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
                      />
                    ))
                  )}
                </div>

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
                  onSendText={(text) => sendMessagePayload(text)}
                  onSendSticker={handleSendSticker}
                  onSendVoice={handleSendVoice}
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
                      <div className="flex items-center gap-gutter-xs min-w-0">
                        <Avatar
                          src={member.profile.avatarUrl}
                          name={member.profile.displayName}
                          size="sm"
                        />
                        <div className="flex flex-col min-w-0">
                          <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {member.profile.displayName}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                            @{member.profile.username}
                          </span>
                        </div>
                      </div>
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
    </AppShell>
  );
}
