import type {
  DirectMessageItem,
  MessageReactionSummary,
  MessageReplyPreview,
} from '../../types/domain';
import { formatMessagePreview } from './components/MessageBubble';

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
