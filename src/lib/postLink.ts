const POST_QUERY_KEY = 'post';

function getAppBaseUrl(): string {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
  const base = env.BASE_URL || '/';
  return base.endsWith('/') ? base : `${base}/`;
}

/**
 * Builds a link that opens a post from outside the app. It points at the app's
 * entry document with the post in the query string, because a host only serves
 * the app for `/` — a deep path like `/posts/<id>` is answered by the host's own
 * 404 page before the app can load. The entry route forwards to the post.
 */
export function buildPostShareUrl(postId: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}${getAppBaseUrl()}?${POST_QUERY_KEY}=${encodeURIComponent(postId)}`;
}

/** Reads the post id carried by a shared link, returning null for ordinary visits. */
export function readSharedPostId(search: string): string | null {
  const postId = new URLSearchParams(search).get(POST_QUERY_KEY);
  const trimmed = postId?.trim();
  return trimmed ? trimmed : null;
}
