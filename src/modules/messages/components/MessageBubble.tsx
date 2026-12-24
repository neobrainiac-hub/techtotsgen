import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar, LinkifiedText, MaterialIcon } from '../../../components/ui';
import type { DirectMessageItem, MessageAttachmentKind } from '../../../types/domain';
import type { ChatTheme } from '../chatAppearance';
import { parsePostShareBody } from '../postShare';

const STICKER_PREFIX = '[[sticker:';
const FORWARD_PREFIX = '[[forwarded:';
const MARKER_SUFFIX = ']]';

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '🎉', '🔥', '🙏'];

export const DEFAULT_MEDIA_LABELS = ['Photo', 'Video', 'Audio clip'];

export function parseStickerBody(body: string): string | null {
  if (body.startsWith(STICKER_PREFIX) && body.endsWith(MARKER_SUFFIX)) {
    return body.slice(STICKER_PREFIX.length, -MARKER_SUFFIX.length);
  }
  return null;
}

export function parseForwardedBody(
  body: string,
): { forwardedFrom: string; text: string } | null {
  if (!body.startsWith(FORWARD_PREFIX)) return null;
  const end = body.indexOf(MARKER_SUFFIX);
  if (end === -1) return null;
  return {
    forwardedFrom: body.slice(FORWARD_PREFIX.length, end).trim() || 'Member',
    text: body.slice(end + MARKER_SUFFIX.length).trim(),
  };
}

export function stripForwarded(body: string): string {
  return parseForwardedBody(body)?.text ?? body;
}

/** Marks a body as forwarded while keeping the original sender's name visible. */
export function buildForwardedBody(senderName: string, body: string): string {
  return `${FORWARD_PREFIX}${senderName}${MARKER_SUFFIX} ${stripForwarded(body)}`.trimEnd();
}

/** Re-applies an existing forwarded marker after the text is edited. */
export function withForwardedBody(originalBody: string, text: string): string {
  const forwarded = parseForwardedBody(originalBody);
  if (!forwarded) return text;
  return `${FORWARD_PREFIX}${forwarded.forwardedFrom}${MARKER_SUFFIX} ${text}`;
}

export function formatMessagePreview(body: string): string {
  const text = stripForwarded(body);
  const sticker = parseStickerBody(text);
  if (sticker) return `Sticker ${sticker}`;
  const postShare = parsePostShareBody(text);
  if (postShare) {
    return postShare.title ? `Shared a post: ${postShare.title}` : 'Shared a post';
  }
  return text.trim() || 'Attachment';
}

export function isDefaultMediaLabel(body: string): boolean {
  return DEFAULT_MEDIA_LABELS.includes(body.trim()) || /^Voice note\b/i.test(body.trim());
}

/** Resolves the attachment type, falling back to the file extension for older rows. */
export function attachmentKindOf(msg: DirectMessageItem): MessageAttachmentKind | null {
  if (msg.attachmentKind) return msg.attachmentKind;
  const url = msg.attachmentUrl;
  if (!url) return null;
  if (/\.(png|jpe?g|gif|webp|avif|svg)(\?|$)/i.test(url)) return 'image';
  if (/\.(mp3|ogg|m4a|wav)(\?|$)/i.test(url)) return 'audio';
  if (/\.(mp4|mov|m4v)(\?|$)/i.test(url)) return 'video';
  if (/\.webm(\?|$)/i.test(url)) {
    return /^Voice note\b/i.test(msg.body.trim()) ? 'audio' : 'video';
  }
  return null;
}

/** Compact clock time for message bubbles, e.g. "10:30am". */
export function formatClockTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date
    .toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
    .replace(/\s+/g, '')
    .toLowerCase();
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
  onEdit?: (msg: DirectMessageItem) => void;
  onDelete?: (msg: DirectMessageItem) => void;
  onForward?: (msg: DirectMessageItem) => void;
}

export function MessageBubble({
  msg,
  isSelf,
  theme,
  showSenderName = true,
  viewerId,
  onToggleReaction,
  onReply,
  onEdit,
  onDelete,
  onForward,
}: MessageBubbleProps) {
  const [showExact, setShowExact] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const actionsRef = useRef<HTMLDivElement | null>(null);
  const deleted = Boolean(msg.deletedAt);
  const forwarded = parseForwardedBody(msg.body);
  const bodyText = forwarded ? forwarded.text : msg.body;
  const sticker = deleted ? null : parseStickerBody(bodyText);
  const postShare = deleted ? null : parsePostShareBody(bodyText);
  const attachmentKind = deleted ? null : attachmentKindOf(msg);
  const showBodyText =
    Boolean(bodyText.trim()) && !sticker && !postShare && !isDefaultMediaLabel(bodyText);
  const reactions = deleted ? [] : msg.reactions ?? [];
  const senderProfilePath =
    !isSelf && msg.sender.username && msg.sender.username !== 'member'
      ? `/profile/${msg.sender.username}`
      : null;
  const senderDisplayName = msg.sender.displayName?.trim() ?? '';
  const showSenderLabel =
    !isSelf &&
    showSenderName &&
    !deleted &&
    Boolean(senderDisplayName) &&
    senderDisplayName.toLowerCase() !== 'member';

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

  useEffect(() => {
    if (!actionsOpen) setConfirmDelete(false);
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

  const forwardedLabel = forwarded ? (
    <span className="inline-flex items-center gap-1 font-label text-[11px] opacity-80">
      <MaterialIcon name="forward" size="sm" />
      <span>Forwarded</span>
    </span>
  ) : null;

  const timestampButton = (extraClass: string) => (
    <button
      type="button"
      onClick={() => setShowExact((prev) => !prev)}
      title={formatExactTime(msg.createdAt)}
      aria-label={`Sent ${formatExactTime(msg.createdAt)}. Show exact time`}
      aria-expanded={showExact}
      className={extraClass}
    >
      {formatClockTime(msg.createdAt)}
      {msg.editedAt && !deleted && <span className="ml-1 opacity-80">· edited</span>}
    </button>
  );

  const mediaBlock = attachmentKind === 'image' && msg.attachmentUrl ? (
    <a
      href={msg.attachmentUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="block rounded-lg overflow-hidden border border-black/10 dark:border-white/15"
    >
      <img
        src={msg.attachmentUrl}
        alt={msg.body || 'Shared photo'}
        loading="lazy"
        className="block max-h-[280px] w-auto max-w-full object-cover"
      />
    </a>
  ) : attachmentKind === 'video' && msg.attachmentUrl ? (
    <video
      controls
      preload="metadata"
      src={msg.attachmentUrl}
      className="block w-full max-w-[320px] max-h-[280px] rounded-lg bg-black"
    />
  ) : attachmentKind === 'audio' && msg.attachmentUrl ? (
    <div className="flex flex-col gap-1 min-w-[200px]">
      <span className="inline-flex items-center gap-1 font-label text-label-md opacity-90">
        <MaterialIcon name="mic" size="sm" />
        <span>{bodyText || 'Voice note'}</span>
      </span>
      <audio controls src={msg.attachmentUrl} className="w-full max-w-[240px] h-9" />
    </div>
  ) : null;

  return (
    <div
      className={`flex items-end gap-gutter-xs ${isSelf ? 'justify-end' : 'justify-start'}`}
    >
      {!isSelf &&
        (senderProfilePath ? (
          <Link
            to={senderProfilePath}
            aria-label={`View ${msg.sender.displayName}'s profile`}
            className="shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60"
          >
            <Avatar src={msg.sender.avatarUrl} name={msg.sender.displayName} size="sm" />
          </Link>
        ) : (
          <Avatar src={msg.sender.avatarUrl} name={msg.sender.displayName} size="sm" />
        ))}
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
              {forwardedLabel}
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
              {forwardedLabel}
              {showSenderLabel && (
                senderProfilePath ? (
                  <Link
                    to={senderProfilePath}
                    className="font-label text-label-md w-fit hover:underline"
                  >
                    {senderDisplayName}
                  </Link>
                ) : (
                  <span className="font-label text-label-md">{senderDisplayName}</span>
                )
              )}
              {deleted ? (
                <p className="font-body text-body-md italic opacity-80">
                  This message was deleted
                </p>
              ) : (
                <>
                  {mediaBlock}
                  {postShare && (
                    <Link
                      to={`/posts/${postShare.postId}`}
                      className="mt-1 flex flex-col overflow-hidden rounded-lg border border-black/10 dark:border-white/15 bg-black/5 dark:bg-white/5 hover:opacity-95 transition-opacity text-left"
                    >
                      {postShare.imageUrl && (
                        <img
                          src={postShare.imageUrl}
                          alt=""
                          loading="lazy"
                          className="w-full max-h-[180px] object-cover"
                        />
                      )}
                      <span className="px-2.5 py-2 flex flex-col gap-0.5">
                        <span className="inline-flex items-center gap-1 font-label text-[11px] uppercase tracking-wide opacity-75">
                          <MaterialIcon name="article" size="sm" />
                          <span>Shared post</span>
                        </span>
                        {postShare.title && (
                          <span className="font-title text-title-md leading-snug">
                            {postShare.title}
                          </span>
                        )}
                        {postShare.excerpt && (
                          <span className="font-body text-body-sm opacity-85 line-clamp-2">
                            {postShare.excerpt}
                          </span>
                        )}
                        <span className="font-body text-[11px] opacity-70">
                          by {postShare.authorName}
                        </span>
                      </span>
                    </Link>
                  )}
                  {showBodyText && (
                    <LinkifiedText
                      text={bodyText}
                      className="font-body text-body-md text-pretty break-words"
                    />
                  )}
                </>
              )}
            </div>
          )}

          {!deleted && (
            <button
              type="button"
              aria-label="Message actions"
              aria-haspopup="dialog"
              aria-expanded={actionsOpen}
              onClick={() => setActionsOpen((prev) => !prev)}
              className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-light-outline-variant dark:border-dark-outline-variant glass-chip text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors cursor-pointer shrink-0"
            >
              <MaterialIcon name="add_reaction" size="sm" />
            </button>
          )}
          {actionsOpen && !deleted && (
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
                {onForward && (
                  <button
                    type="button"
                    onClick={() => {
                      onForward(msg);
                      setActionsOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg font-label text-label-md text-left text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
                  >
                    <MaterialIcon name="forward" size="sm" />
                    <span>Forward</span>
                  </button>
                )}
                {onEdit && isSelf && (
                  <button
                    type="button"
                    onClick={() => {
                      onEdit(msg);
                      setActionsOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg font-label text-label-md text-left text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
                  >
                    <MaterialIcon name="edit" size="sm" />
                    <span>Edit</span>
                  </button>
                )}
                {onDelete && isSelf && (
                  confirmDelete ? (
                    <div className="flex items-center gap-1 px-1 py-1">
                      <span className="font-body text-[11px] text-light-on-surface dark:text-dark-on-surface">
                        Delete this message?
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDelete(false);
                          setActionsOpen(false);
                        }}
                        className="px-1.5 py-1 rounded-md font-label text-[11px] hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDelete(false);
                          setActionsOpen(false);
                          onDelete(msg);
                        }}
                        className="px-1.5 py-1 rounded-md font-label text-[11px] font-semibold text-light-error dark:text-dark-error hover:bg-light-error-container/60 dark:hover:bg-dark-error-container/60 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg font-label text-label-md text-left text-light-error dark:text-dark-error hover:bg-light-error-container/50 dark:hover:bg-dark-error-container/50 cursor-pointer"
                    >
                      <MaterialIcon name="delete" size="sm" />
                      <span>Delete</span>
                    </button>
                  )
                )}
              </div>
            )}
        </div>

        <div className="flex items-center gap-1">
          {timestampButton(
            'font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface tabular-nums cursor-pointer',
          )}
        </div>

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
