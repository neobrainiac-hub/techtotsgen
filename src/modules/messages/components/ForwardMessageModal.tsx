import { useMemo, useState } from 'react';
import { Avatar, Input, MaterialIcon, Modal } from '../../../components/ui';
import type { ConversationSummary, DirectMessageItem } from '../../../types/domain';
import { attachmentKindOf, formatMessagePreview } from './MessageBubble';

interface ForwardMessageModalProps {
  open: boolean;
  onClose: () => void;
  conversations: ConversationSummary[];
  message: DirectMessageItem | null;
  forwarding?: boolean;
  onForward: (conversationId: string) => void;
}

const ATTACHMENT_LABELS = {
  image: 'Photo',
  video: 'Video',
  audio: 'Audio clip',
} as const;

export function ForwardMessageModal({
  open,
  onClose,
  conversations,
  message,
  forwarding = false,
  onForward,
}: ForwardMessageModalProps) {
  const [query, setQuery] = useState('');

  const options = useMemo(() => {
    const accepted = conversations.filter((c) => c.viewerRequestStatus === 'accepted');
    const q = query.trim().toLowerCase();
    if (!q) return accepted;
    return accepted.filter(
      (c) =>
        c.title.toLowerCase().includes(q) || c.lastMessageText.toLowerCase().includes(q),
    );
  }, [conversations, query]);

  const attachmentKind = message ? attachmentKindOf(message) : null;
  const previewText = message ? formatMessagePreview(message.body) : '';

  return (
    <Modal open={open && Boolean(message)} onClose={onClose} title="Forward message">
      <div className="flex flex-col gap-gutter-md">
        <div className="p-gutter-sm rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container flex items-start gap-gutter-xs">
          <MaterialIcon
            name={attachmentKind ? 'perm_media' : 'chat'}
            size="md"
            className="text-light-primary dark:text-dark-primary shrink-0 mt-0.5"
          />
          <div className="flex flex-col min-w-0">
            <span className="font-label text-[11px] font-semibold text-light-on-surface dark:text-dark-on-surface">
              Forwarding from {message?.sender.displayName ?? 'this thread'}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-words line-clamp-3">
              {attachmentKind ? `${ATTACHMENT_LABELS[attachmentKind]} · ${previewText}` : previewText}
            </span>
          </div>
        </div>

        <Input
          icon="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search conversations..."
          aria-label="Search conversations to forward to"
        />

        {options.length === 0 ? (
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            No conversations to forward to yet.
          </p>
        ) : (
          <div className="flex flex-col gap-1 max-h-[46dvh] overflow-y-auto">
            {options.map((conv) => (
              <button
                key={conv.id}
                type="button"
                disabled={forwarding}
                onClick={() => onForward(conv.id)}
                className="w-full text-left p-2.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer flex items-center gap-gutter-sm disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {conv.type === 'group' ? (
                  <div className="w-9 h-9 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center shrink-0">
                    <MaterialIcon name="groups" size="md" />
                  </div>
                ) : (
                  <Avatar src={conv.avatarUrl} name={conv.title} size="md" />
                )}
                <div className="flex flex-col min-w-0 flex-1">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                    {conv.title}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {conv.type === 'group' ? 'Group chat' : 'Direct message'}
                  </span>
                </div>
                <MaterialIcon
                  name="forward"
                  size="md"
                  className="text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
