import { useEffect, useRef, useState } from 'react';
import { Avatar, MaterialIcon } from '../../../components/ui';
import { formatRelativeTime } from '../../../services/socialService';
import type { DirectMessageItem } from '../../../types/domain';
import type { ChatTheme } from '../chatAppearance';

const STICKER_PREFIX = '[[sticker:';
const STICKER_SUFFIX = ']]';

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '🎉', '🔥', '🙏'];

export function parseStickerBody(body: string): string | null {
  if (body.startsWith(STICKER_PREFIX) && body.endsWith(STICKER_SUFFIX)) {
    return body.slice(STICKER_PREFIX.length, -STICKER_SUFFIX.length);
  }
  return null;
}

export function formatMessagePreview(body: string): string {
  const sticker = parseStickerBody(body);
  if (sticker) return `Sticker ${sticker}`;
  return body;
}

export function isVoiceNote(msg: DirectMessageItem): boolean {
  if (!msg.attachmentUrl) return false;
  return (
    msg.body.startsWith('Voice note') ||
    msg.attachmentUrl.startsWith('data:audio') ||
    /\.(webm|mp3|ogg|m4a|wav)(\?|$)/i.test(msg.attachmentUrl)
  );
}

export function formatExactTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Unknown time';
  return date.toLocaleString(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  });
}

interface MessageBubbleProps {
  msg: DirectMessageItem;
  isSelf: boolean;
  theme: ChatTheme;
  showSenderName?: boolean;
  viewerId: string;
  onToggleReaction?: (messageId: string, emoji: string) => void;
  onReply?: (msg: DirectMessageItem) => void;
}

export function MessageBubble({
  msg,
  isSelf,
  theme,
  showSenderName = true,
  viewerId,
  onToggleReaction,
  onReply,
}: MessageBubbleProps) {
  const [showExact, setShowExact] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsRef = useRef<HTMLDivElement | null>(null);
  const sticker = parseStickerBody(msg.body);
  const voice = isVoiceNote(msg);
  const reactions = msg.reactions ?? [];

  useEffect(() => {
    if (!actionsOpen) return;
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (!actionsRef.current?.contains(event.target as Node)) setActionsOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setActionsOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [actionsOpen]);

  const replyPreview = msg.replyTo ? (
    <div
      className={`mb-1 pl-2 border-l-2 text-left opacity-85 ${
        isSelf
          ? 'border-current/40'
          : 'border-light-primary dark:border-dark-primary'
      }`}
    >
      <span className="block font-label text-[11px] font-semibold truncate max-w-[180px]">
        {msg.replyTo.senderName}
      </span>
      <span className="block font-body text-[11px] line-clamp-2 break-words">
        {formatMessagePreview(msg.replyTo.body)}
      </span>
    </div>
  ) : null;

  return (
    <div
      className={`flex items-end gap-gutter-xs ${isSelf ? 'justify-end' : 'justify-start'}`}
    >
      {!isSelf && <Avatar src={msg.sender.avatarUrl} name={msg.sender.displayName} size="sm" />}
      <div className={`max-w-[82%] flex flex-col gap-0.5 ${isSelf ? 'items-end' : 'items-start'}`}>
        <div
          ref={actionsRef}
          className={`relative flex items-end gap-1 ${
            isSelf ? 'flex-row-reverse' : 'flex-row'
          }`}
        >
          {sticker ? (
            <div className="flex flex-col items-start">
              {replyPreview}
              <div
                className="text-[64px] leading-none select-none py-1"
                role="img"
                aria-label={`Sticker ${sticker}`}
              >
                {sticker}
              </div>
            </div>
          ) : (
            <div
              className={`rounded-xl px-gutter-md py-gutter-sm flex flex-col gap-0.5 ${
                isSelf ? theme.selfBubble : theme.otherBubble
              }`}
            >
              {replyPreview}
              {!isSelf && showSenderName && (
                <span className="font-label text-label-md">{msg.sender.displayName}</span>
              )}
              {voice ? (
                <div className="flex flex-col gap-1 min-w-[200px]">
                  <span className="inline-flex items-center gap-1 font-label text-label-md opacity-90">
                    <MaterialIcon name="mic" size="sm" />
                    <span>{msg.body || 'Voice note'}</span>
                  </span>
                  <audio controls src={msg.attachmentUrl ?? undefined} className="w-full max-w-[240px] h-9" />
                </div>
              ) : (
                <p className="font-body text-body-md text-pretty break-words">{msg.body}</p>
              )}
              <button
                type="button"
                onClick={() => setShowExact((prev) => !prev)}
                title={formatExactTime(msg.createdAt)}
                aria-label={`Sent ${formatExactTime(msg.createdAt)}. Show exact time`}
                aria-expanded={showExact}
                className="font-mono text-[11px] opacity-75 hover:opacity-100 self-end tabular-nums cursor-pointer underline-offset-2 hover:underline"
              >
                {formatRelativeTime(msg.createdAt)}
              </button>
            </div>
          )}

          <button
            type="button"
            aria-label="React or reply to message"
            aria-haspopup="dialog"
            aria-expanded={actionsOpen}
            onClick={() => setActionsOpen((prev) => !prev)}
            className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-light-outline-variant dark:border-dark-outline-variant glass-chip text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors cursor-pointer shrink-0"
          >
            <MaterialIcon name="add_reaction" size="sm" />
          </button>
          {actionsOpen && (
            <div
              role="dialog"
              aria-label="Message actions"
              className={`absolute bottom-full mb-1 z-30 w-max max-w-[240px] p-1.5 rounded-xl glass-chip border border-light-outline-variant dark:border-dark-outline-variant shadow-lg flex flex-col gap-1 ${
                isSelf ? 'right-0' : 'left-0'
              }`}
            >
                <div className="flex items-center gap-0.5">
                  {QUICK_REACTIONS.map((emoji) => {
                    const active = reactions.some(
                      (r) => r.emoji === emoji && r.userIds.includes(viewerId),
                    );
                    return (
                      <button
                        key={emoji}
                        type="button"
                        aria-label={`${active ? 'Remove' : 'Add'} ${emoji} reaction`}
                        aria-pressed={active}
                        onClick={() => {
                          onToggleReaction?.(msg.id, emoji);
                          setActionsOpen(false);
                        }}
                        className={`w-8 h-8 rounded-lg text-lg leading-none flex items-center justify-center cursor-pointer transition-colors ${
                          active
                            ? 'bg-light-primary/15 dark:bg-dark-primary/25 ring-1 ring-light-primary/40 dark:ring-dark-primary/40'
                            : 'hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                        }`}
                      >
                        {emoji}
                      </button>
                    );
                  })}
                </div>
                {onReply && (
                  <button
                    type="button"
                    onClick={() => {
                      onReply(msg);
                      setActionsOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg font-label text-label-md text-left text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
                  >
                    <MaterialIcon name="reply" size="sm" />
                    <span>Reply</span>
                  </button>
                )}
              </div>
            )}
        </div>

        {sticker && (
          <button
            type="button"
            onClick={() => setShowExact((prev) => !prev)}
            title={formatExactTime(msg.createdAt)}
            aria-label={`Sent ${formatExactTime(msg.createdAt)}. Show exact time`}
            aria-expanded={showExact}
            className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface tabular-nums cursor-pointer"
          >
            {formatRelativeTime(msg.createdAt)}
          </button>
        )}

        {reactions.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-0.5">
            {reactions.map((reaction) => {
              const active = reaction.userIds.includes(viewerId);
              return (
                <button
                  key={reaction.emoji}
                  type="button"
                  aria-pressed={active}
                  aria-label={`${active ? 'Remove' : 'Add'} ${reaction.emoji} reaction (${reaction.userIds.length})`}
                  onClick={() => onToggleReaction?.(msg.id, reaction.emoji)}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[12px] leading-none cursor-pointer transition-colors ${
                    active
                      ? 'bg-light-primary/15 dark:bg-dark-primary/25 border-light-primary/50 dark:border-dark-primary/50 text-light-primary dark:text-dark-primary'
                      : 'glass-chip border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                  }`}
                >
                  <span>{reaction.emoji}</span>
                  <span className="font-mono tabular-nums">{reaction.userIds.length}</span>
                </button>
              );
            })}
          </div>
        )}

        {showExact && (
          <span
            role="status"
            className="font-mono text-[11px] px-2 py-1 rounded-lg glass-chip text-light-on-surface dark:text-dark-on-surface tabular-nums"
          >
            {formatExactTime(msg.createdAt)}
          </span>
        )}
      </div>
    </div>
  );
}
