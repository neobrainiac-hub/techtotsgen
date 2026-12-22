import type { FeedPost } from '../../types/domain';

const POST_SHARE_PREFIX = '[[postshare:';
const POST_SHARE_SUFFIX = ']]';

export interface PostSharePayload {
  postId: string;
  title: string;
  authorName: string;
  authorUsername: string;
  excerpt: string;
  imageUrl: string | null;
}

function encode(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function decode(value: string): string {
  const binary = atob(value);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Encodes a post as a chat message body so the bubble can render a rich card. */
export function buildPostShareBody(post: FeedPost): string {
  const payload: PostSharePayload = {
    postId: post.id,
    title: post.title ?? '',
    authorName: post.author.displayName,
    authorUsername: post.author.username,
    excerpt: post.body.length > 140 ? `${post.body.slice(0, 140)}…` : post.body,
    imageUrl: post.mediaUrls[0] ?? null,
  };
  return `${POST_SHARE_PREFIX}${encode(JSON.stringify(payload))}${POST_SHARE_SUFFIX}`;
}

/** Reads a post share marker, returning null for ordinary message bodies. */
export function parsePostShareBody(body: string): PostSharePayload | null {
  if (!body.startsWith(POST_SHARE_PREFIX) || !body.endsWith(POST_SHARE_SUFFIX)) return null;
  try {
    const raw = body.slice(POST_SHARE_PREFIX.length, -POST_SHARE_SUFFIX.length);
    const parsed = JSON.parse(decode(raw)) as Partial<PostSharePayload> | null;
    if (!parsed || typeof parsed.postId !== 'string' || !parsed.postId) return null;
    return {
      postId: parsed.postId,
      title: typeof parsed.title === 'string' ? parsed.title : '',
      authorName: typeof parsed.authorName === 'string' ? parsed.authorName : 'Member',
      authorUsername:
        typeof parsed.authorUsername === 'string' ? parsed.authorUsername : 'member',
      excerpt: typeof parsed.excerpt === 'string' ? parsed.excerpt : '',
      imageUrl: typeof parsed.imageUrl === 'string' ? parsed.imageUrl : null,
    };
  } catch {
    return null;
  }
}
