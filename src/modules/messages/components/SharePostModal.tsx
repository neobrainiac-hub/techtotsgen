import { useEffect, useMemo, useState } from 'react';
import {
  Avatar,
  Button,
  ErrorBanner,
  Input,
  LoadingSkeleton,
  MaterialIcon,
  Modal,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { buildPostShareUrl } from '../../../lib/postLink';
import { formatAuthError } from '../../../services/authService';
import {
  fetchConversationsInbox,
  recordPreviewMessage,
  sendDirectMessage,
} from '../../../services/messagesService';
import type { ConversationSummary, DirectMessageItem, FeedPost } from '../../../types/domain';
import { buildPostShareBody } from '../postShare';

interface SharePostModalProps {
  open: boolean;
  post: FeedPost;
  onClose: () => void;
}

export function SharePostModal({ open, post, onClose }: SharePostModalProps) {
  const { user, profile, isConfigured } = useAuth();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [sentId, setSentId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    setSentId(null);
    setError(null);
    setSearch('');
    let active = true;
    setLoading(true);
    fetchConversationsInbox(user?.id ?? null)
      .then((res) => {
        if (!active) return;
        setConversations(res.conversations.filter((c) => c.viewerRequestStatus === 'accepted'));
      })
      .catch((err) => {
        if (active) setError(formatAuthError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, user?.id]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) => c.title.toLowerCase().includes(q) || c.subtitle.toLowerCase().includes(q),
    );
  }, [conversations, search]);

  const shareUrl = buildPostShareUrl(post.id);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleSend = async (conversation: ConversationSummary) => {
    setError(null);
    setSendingId(conversation.id);
    const body = buildPostShareBody(post);
    const senderSummary = {
      id: user?.id ?? 'preview-current-user',
      displayName: profile?.displayName || profile?.username || 'Jordan Cole',
      username: profile?.username || 'jordan_builds',
      avatarUrl: profile?.avatarUrl ?? null,
      primaryRole: profile?.primaryRole ?? 'learner',
    };

    try {
      if (!isConfigured || !user) {
        const localMessage: DirectMessageItem = {
          id: `pm-share-${Date.now()}`,
          conversationId: conversation.id,
          senderId: senderSummary.id,
          sender: senderSummary,
          body,
          attachmentUrl: null,
          attachmentKind: null,
          createdAt: new Date().toISOString(),
          reactions: [],
        };
        recordPreviewMessage(localMessage);
      } else {
        await sendDirectMessage({
          conversationId: conversation.id,
          senderId: user.id,
          senderSummary,
          body,
        });
      }
      setSentId(conversation.id);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSendingId(null);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Share post">
      <div className="flex flex-col gap-gutter-md">
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Send this post into a chat as a rich card, or copy its link to share anywhere.
        </p>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <Button type="button" variant="secondary" size="sm" onClick={() => void handleCopy()}>
            <MaterialIcon name={copied ? 'check' : 'link'} size="sm" />
            <span>{copied ? 'Link copied' : 'Copy link'}</span>
          </Button>
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate min-w-0">
            {shareUrl}
          </span>
        </div>

        {error && <ErrorBanner title="Could not share post" message={error} />}

        <Input
          icon="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search chats..."
          aria-label="Search conversations to share into"
        />

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : filtered.length === 0 ? (
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            No chats available. Start a conversation from Messages first.
          </p>
        ) : (
          <div className="flex flex-col gap-1">
            {filtered.map((conversation) => {
              const sent = sentId === conversation.id;
              return (
                <div
                  key={conversation.id}
                  className="flex items-center justify-between gap-gutter-sm p-2 rounded-lg hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
                >
                  <div className="flex items-center gap-gutter-sm min-w-0">
                    {conversation.type === 'group' ? (
                      <div className="w-9 h-9 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center shrink-0">
                        <MaterialIcon name="groups" size="md" />
                      </div>
                    ) : (
                      <Avatar src={conversation.avatarUrl} name={conversation.title} size="md" />
                    )}
                    <div className="flex flex-col min-w-0">
                      <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
                        {conversation.title}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {conversation.subtitle}
                      </span>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant={sent ? 'secondary' : 'primary'}
                    size="sm"
                    disabled={sent || sendingId === conversation.id}
                    onClick={() => void handleSend(conversation)}
                  >
                    {sent ? (
                      <>
                        <MaterialIcon name="check" size="sm" />
                        <span>Sent</span>
                      </>
                    ) : sendingId === conversation.id ? (
                      'Sending...'
                    ) : (
                      'Send'
                    )}
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
