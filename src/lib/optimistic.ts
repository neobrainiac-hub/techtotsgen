import type {
  AuthorSummary,
  CommunitySummary,
  ConversationSummary,
  FeedPost,
  LiveParticipant,
  ProjectWorkspace,
} from '../types/domain';

export async function executeWithRollback<T>(params: {
  snapshot: T;
  optimisticValue: T;
  applyState: (value: T) => void;
  commit: () => Promise<void>;
  onError?: (err: unknown) => void;
  rethrow?: boolean;
}): Promise<boolean> {
  params.applyState(params.optimisticValue);
  try {
    await params.commit();
    return true;
  } catch (err) {
    params.applyState(params.snapshot);
    params.onError?.(err);
    if (params.rethrow) {
      throw err;
    }
    return false;
  }
}

export function applyOptimisticPostLike(posts: FeedPost[], postId: string): FeedPost[] {
  return posts.map((p) => {
    if (p.id !== postId) return p;
    const nextLiked = !p.viewerHasLiked;
    return {
      ...p,
      viewerHasLiked: nextLiked,
      likesCount: Math.max(0, p.likesCount + (nextLiked ? 1 : -1)),
    };
  });
}

export function applyOptimisticSinglePostLike(post: FeedPost | null): FeedPost | null {
  if (!post) return null;
  const nextLiked = !post.viewerHasLiked;
  return {
    ...post,
    viewerHasLiked: nextLiked,
    likesCount: Math.max(0, post.likesCount + (nextLiked ? 1 : -1)),
  };
}

export function applyOptimisticPostSave(
  posts: FeedPost[],
  postId: string,
  filter?: string,
): FeedPost[] {
  const updated = posts.map((p) => {
    if (p.id !== postId) return p;
    const nextSaved = !p.viewerHasSaved;
    return {
      ...p,
      viewerHasSaved: nextSaved,
      savesCount: Math.max(0, p.savesCount + (nextSaved ? 1 : -1)),
    };
  });

  if (filter === 'saved') {
    return updated.filter((p) => (p.id === postId ? p.viewerHasSaved : true));
  }
  return updated;
}

export function applyOptimisticSinglePostSave(post: FeedPost | null): FeedPost | null {
  if (!post) return null;
  const nextSaved = !post.viewerHasSaved;
  return {
    ...post,
    viewerHasSaved: nextSaved,
    savesCount: Math.max(0, post.savesCount + (nextSaved ? 1 : -1)),
  };
}

export function applyOptimisticPostUpdate(
  posts: FeedPost[],
  postId: string,
  nextBody: string,
): FeedPost[] {
  return posts.map((p) => (p.id === postId ? { ...p, body: nextBody } : p));
}

export function applyOptimisticSinglePostUpdate(
  post: FeedPost | null,
  nextBody: string,
): FeedPost | null {
  return post ? { ...post, body: nextBody } : null;
}

export function applyOptimisticPostDelete(posts: FeedPost[], postId: string): FeedPost[] {
  return posts.filter((p) => p.id !== postId);
}

export function applyOptimisticCommunityJoin(
  community: CommunitySummary | null,
  nextStatus: 'active' | 'none',
): CommunitySummary | null {
  if (!community) return null;
  return {
    ...community,
    viewerMembershipStatus: nextStatus,
    membersCount: Math.max(1, community.membersCount + (nextStatus === 'active' ? 1 : -1)),
  };
}

export function applyOptimisticGroupMuted(
  conversation: ConversationSummary | null,
  nextMuted: boolean,
): ConversationSummary | null {
  return conversation ? { ...conversation, viewerIsMuted: nextMuted } : null;
}

export function applyOptimisticGroupApproval(
  conversation: ConversationSummary | null,
  nextApproval: boolean,
): ConversationSummary | null {
  return conversation ? { ...conversation, requireInviteApproval: nextApproval } : null;
}

export function applyOptimisticLiveHand(
  participants: LiveParticipant[],
  params: {
    sessionId: string;
    userId: string;
    handRaised: boolean;
    profile: AuthorSummary;
  },
): LiveParticipant[] {
  const exists = participants.some((p) => p.userId === params.userId);
  if (!exists) {
    return [
      ...participants,
      {
        sessionId: params.sessionId,
        userId: params.userId,
        role: 'participant',
        handRaised: params.handRaised,
        profile: params.profile,
      },
    ];
  }
  return participants.map((p) =>
    p.userId === params.userId ? { ...p, handRaised: params.handRaised } : p,
  );
}

export function applyOptimisticMilestoneToggle(
  workspace: ProjectWorkspace | null,
  milestoneId: string,
  nextCompleted: boolean,
): ProjectWorkspace | null {
  if (!workspace) return null;
  return {
    ...workspace,
    milestones: workspace.milestones.map((m) =>
      m.id === milestoneId ? { ...m, isCompleted: nextCompleted } : m,
    ),
  };
}
