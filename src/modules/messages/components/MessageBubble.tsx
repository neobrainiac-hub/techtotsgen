import { useState } from 'react';
import { Avatar, MaterialIcon } from '../../../components/ui';
import { formatRelativeTime } from '../../../services/socialService';
import type { DirectMessageItem } from '../../../types/domain';
import type { ChatTheme } from '../chatAppearance';

const STICKER_PREFIX = '[[sticker:';
const STICKER_SUFFIX = ']]';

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
}

export function MessageBubble({ msg, isSelf, theme, showSenderName = true }: MessageBubbleProps) {
  const [showExact, setShowExact] = useState(false);
  const sticker = parseStickerBody(msg.body);
  const voice = isVoiceNote(msg);

  return (
    <div
      className={`flex items-end gap-gutter-xs ${isSelf ? 'justify-end' : 'justify-start'}`}
    >
      {!isSelf && <Avatar src={msg.sender.avatarUrl} name={msg.sender.displayName} size="sm" />}
      <div className={`max-w-[78%] flex flex-col gap-0.5 ${isSelf ? 'items-end' : 'items-start'}`}>
        {sticker ? (
          <div
            className="text-[64px] leading-none select-none py-1"
            role="img"
            aria-label={`Sticker ${sticker}`}
          >
            {sticker}
          </div>
        ) : (
          <div
            className={`rounded-xl px-gutter-md py-gutter-sm flex flex-col gap-0.5 ${
              isSelf ? theme.selfBubble : theme.otherBubble
            }`}
          >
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
