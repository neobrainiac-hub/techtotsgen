/**
 * Connection helpers. The app treats a lost connection as a wait, never as an
 * error: screens keep their loading state and retry until the network returns.
 */

const NETWORK_ERROR_HINTS = [
  'failed to fetch',
  'networkerror',
  'network error',
  'network request failed',
  'network unreachable',
  'fetch failed',
  'load failed',
  'err_internet_disconnected',
  'err_network',
  'err_name_not_resolved',
  'err_connection',
  'econnrefused',
  'enotfound',
  'etimedout',
  'timed out',
  'timeout',
  'offline',
];

function readErrorMessage(error: unknown): string {
  if (!error || typeof error !== 'object') return '';
  const message = (error as { message?: unknown }).message;
  return typeof message === 'string' ? message.toLowerCase() : '';
}

/** True when a failure means "no connection right now" rather than a real error. */
export function isNetworkError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  const message = readErrorMessage(error);
  if (!message) return false;
  return NETWORK_ERROR_HINTS.some((hint) => message.includes(hint));
}

/** Resolves after `delayMs`, or as soon as the browser reports it is back online. */
export function waitForConnection(delayMs: number): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      setTimeout(resolve, delayMs);
      return;
    }
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      window.removeEventListener('online', finish);
      resolve();
    };
    const timer = window.setTimeout(finish, delayMs);
    window.addEventListener('online', finish);
  });
}

/**
 * Runs `task`, retrying with a growing delay for as long as it fails because of
 * the connection. Anything else is rethrown to the caller.
 */
export async function retryOnNetworkError<T>(
  task: () => Promise<T>,
  options: {
    isActive?: () => boolean;
    onRetry?: () => void;
    initialDelayMs?: number;
    maxDelayMs?: number;
  } = {},
): Promise<T> {
  const { isActive = () => true, onRetry, initialDelayMs = 1500, maxDelayMs = 15000 } = options;
  let delay = initialDelayMs;

  for (;;) {
    try {
      return await task();
    } catch (error) {
      if (!isActive() || !isNetworkError(error)) throw error;
      onRetry?.();
      await waitForConnection(delay);
      delay = Math.min(delay * 2, maxDelayMs);
    }
  }
}
