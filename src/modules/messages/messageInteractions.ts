import type {
  DirectMessageItem,
  MessageAttachmentKind,
  MessageReactionSummary,
  MessageReplyPreview,
} from '../../types/domain';
import { formatMessagePreview, stripForwarded } from './components/MessageBubble';

/** Text the viewer sees (and edits) once a forwarded marker is stripped. */
export function messageEditableText(msg: DirectMessageItem): string {
  return stripForwarded(msg.body);
}

export function applyMessageEdit(
  messages: DirectMessageItem[],
  messageId: string,
  body: string,
  editedAt: string,
): DirectMessageItem[] {
  return messages.map((m) => (m.id === messageId ? { ...m, body, editedAt } : m));
}

export function applyMessageDelete(
  messages: DirectMessageItem[],
  messageId: string,
  deletedAt: string,
): DirectMessageItem[] {
  return messages.map((m) =>
    m.id === messageId
      ? {
          ...m,
          body: '',
          attachmentUrl: null,
          attachmentKind: null,
          deletedAt,
          reactions: [],
        }
      : m,
  );
}

/** Applies a realtime edit/delete without dropping local reaction counts. */
export function applyMessageUpdate(
  messages: DirectMessageItem[],
  updated: DirectMessageItem,
): DirectMessageItem[] {
  return messages.map((m) =>
    m.id === updated.id ? { ...m, ...updated, reactions: m.reactions ?? updated.reactions } : m,
  );
}

export function messageKindForFile(file: File): MessageAttachmentKind | null {
  const type = (file.type || '').toLowerCase();
  if (type.startsWith('image/')) return 'image';
  if (type.startsWith('video/')) return 'video';
  if (type.startsWith('audio/')) return 'audio';
  return null;
}

export function mediaLabelForKind(kind: MessageAttachmentKind): string {
  return kind === 'image' ? 'Photo' : kind === 'video' ? 'Video' : 'Audio clip';
}

export function toggleReactionSummary(
  reactions: MessageReactionSummary[],
  emoji: string,
  viewerId: string,
): MessageReactionSummary[] {
  const existing = reactions.find((r) => r.emoji === emoji);
  const hasReacted = existing?.userIds.includes(viewerId) ?? false;

  if (hasReacted) {
    return reactions
      .map((r) =>
        r.emoji === emoji
          ? { ...r, userIds: r.userIds.filter((id) => id !== viewerId) }
          : r,
      )
      .filter((r) => r.userIds.length > 0);
  }

  if (existing) {
    return reactions.map((r) =>
      r.emoji === emoji ? { ...r, userIds: [...r.userIds, viewerId] } : r,
    );
  }

  return [...reactions, { emoji, userIds: [viewerId] }];
}

export function applyReactionEvent(
  reactions: MessageReactionSummary[],
  emoji: string,
  userId: string,
  added: boolean,
): MessageReactionSummary[] {
  const existing = reactions.find((r) => r.emoji === emoji);
  const hasReacted = existing?.userIds.includes(userId) ?? false;

  if (added === hasReacted) return reactions;

  if (added) {
    if (existing) {
      return reactions.map((r) =>
        r.emoji === emoji ? { ...r, userIds: [...r.userIds, userId] } : r,
      );
    }
    return [...reactions, { emoji, userIds: [userId] }];
  }

  return reactions
    .map((r) =>
      r.emoji === emoji ? { ...r, userIds: r.userIds.filter((id) => id !== userId) } : r,
    )
    .filter((r) => r.userIds.length > 0);
}

export function applyReactionToggle(
  messages: DirectMessageItem[],
  messageId: string,
  emoji: string,
  viewerId: string,
): DirectMessageItem[] {
  return messages.map((m) =>
    m.id === messageId
      ? { ...m, reactions: toggleReactionSummary(m.reactions ?? [], emoji, viewerId) }
      : m,
  );
}

export function applyReactionChangeToMessages(
  messages: DirectMessageItem[],
  event: { messageId: string; emoji: string; userId: string; added: boolean },
): DirectMessageItem[] {
  return messages.map((m) =>
    m.id === event.messageId
      ? {
          ...m,
          reactions: applyReactionEvent(
            m.reactions ?? [],
            event.emoji,
            event.userId,
            event.added,
          ),
        }
      : m,
  );
}

export function buildReplyPreview(msg: DirectMessageItem): MessageReplyPreview {
  return {
    id: msg.id,
    senderName: msg.sender.displayName,
    body: formatMessagePreview(msg.body),
  };
}
