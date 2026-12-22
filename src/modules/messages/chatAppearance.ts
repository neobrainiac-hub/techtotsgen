import { useCallback, useEffect, useState, type CSSProperties } from 'react';

export type ChatThemeId = 'default' | 'midnight' | 'sunset' | 'forest' | 'ocean';
export type ChatWallpaperId = 'none' | 'dots' | 'grid' | 'waves' | 'stars';

export interface ChatTheme {
  id: ChatThemeId;
  label: string;
  swatch: string;
  selfBubble: string;
  otherBubble: string;
}

export const CHAT_THEMES: ChatTheme[] = [
  {
    id: 'default',
    label: 'Default',
    swatch: 'linear-gradient(135deg,#2563EB,#7C3AED)',
    selfBubble:
      'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container',
    otherBubble:
      'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant',
  },
  {
    id: 'midnight',
    label: 'Midnight',
    swatch: 'linear-gradient(135deg,#1E293B,#475569)',
    selfBubble: 'bg-slate-800 text-white dark:bg-slate-700 dark:text-white',
    otherBubble: 'bg-slate-100 text-slate-900 border border-slate-200 dark:bg-slate-900 dark:text-slate-100 dark:border-slate-700',
  },
  {
    id: 'sunset',
    label: 'Sunset',
    swatch: 'linear-gradient(135deg,#F97316,#EC4899)',
    selfBubble: 'bg-gradient-to-br from-orange-500 to-pink-500 text-white',
    otherBubble: 'bg-orange-50 text-orange-950 border border-orange-200 dark:bg-orange-950/40 dark:text-orange-50 dark:border-orange-900',
  },
  {
    id: 'forest',
    label: 'Forest',
    swatch: 'linear-gradient(135deg,#059669,#065F46)',
    selfBubble: 'bg-emerald-600 text-white',
    otherBubble: 'bg-emerald-50 text-emerald-950 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-50 dark:border-emerald-900',
  },
  {
    id: 'ocean',
    label: 'Ocean',
    swatch: 'linear-gradient(135deg,#0EA5E9,#6366F1)',
    selfBubble: 'bg-sky-600 text-white',
    otherBubble: 'bg-sky-50 text-sky-950 border border-sky-200 dark:bg-sky-950/40 dark:text-sky-50 dark:border-sky-900',
  },
];

export const CHAT_WALLPAPERS: { id: ChatWallpaperId; label: string; style: CSSProperties }[] = [
  { id: 'none', label: 'Plain', style: {} },
  {
    id: 'dots',
    label: 'Dots',
    style: {
      backgroundImage: 'radial-gradient(rgba(99,102,241,0.18) 1px, transparent 1px)',
      backgroundSize: '18px 18px',
    },
  },
  {
    id: 'grid',
    label: 'Grid',
    style: {
      backgroundImage:
        'linear-gradient(rgba(99,102,241,0.10) 1px, transparent 1px), linear-gradient(90deg, rgba(99,102,241,0.10) 1px, transparent 1px)',
      backgroundSize: '24px 24px',
    },
  },
  {
    id: 'waves',
    label: 'Waves',
    style: {
      backgroundImage:
        'repeating-radial-gradient(circle at 50% 120%, transparent 0, transparent 18px, rgba(124,58,237,0.10) 18px, rgba(124,58,237,0.10) 20px)',
    },
  },
  {
    id: 'stars',
    label: 'Stars',
    style: {
      backgroundImage:
        'radial-gradient(1.5px 1.5px at 20% 30%, rgba(255,255,255,0.7) 50%, transparent 51%), radial-gradient(1px 1px at 70% 20%, rgba(255,255,255,0.6) 50%, transparent 51%), radial-gradient(1.5px 1.5px at 45% 75%, rgba(255,255,255,0.5) 50%, transparent 51%), radial-gradient(1px 1px at 85% 60%, rgba(255,255,255,0.6) 50%, transparent 51%)',
      backgroundSize: '120px 120px',
      backgroundColor: 'rgba(15,23,42,0.06)',
    },
  },
];

const STORAGE_PREFIX = 'techtotsgen:chat-appearance:';

interface StoredAppearance {
  theme: ChatThemeId;
  wallpaper: ChatWallpaperId;
}

function readStored(conversationId: string | null): StoredAppearance {
  if (!conversationId) return { theme: 'default', wallpaper: 'none' };
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${conversationId}`);
    if (!raw) return { theme: 'default', wallpaper: 'none' };
    const parsed = JSON.parse(raw) as Partial<StoredAppearance>;
    const theme = CHAT_THEMES.some((t) => t.id === parsed.theme) ? (parsed.theme as ChatThemeId) : 'default';
    const wallpaper = CHAT_WALLPAPERS.some((w) => w.id === parsed.wallpaper)
      ? (parsed.wallpaper as ChatWallpaperId)
      : 'none';
    return { theme, wallpaper };
  } catch {
    return { theme: 'default', wallpaper: 'none' };
  }
}

export function useChatAppearance(conversationId: string | null) {
  const [appearance, setAppearance] = useState<StoredAppearance>(() => readStored(conversationId));

  useEffect(() => {
    setAppearance(readStored(conversationId));
  }, [conversationId]);

  const update = useCallback(
    (patch: Partial<StoredAppearance>) => {
      setAppearance((prev) => {
        const next = { ...prev, ...patch };
        if (conversationId) {
          try {
            window.localStorage.setItem(`${STORAGE_PREFIX}${conversationId}`, JSON.stringify(next));
          } catch {
            // Storage may be unavailable; keep the in-memory choice.
          }
        }
        return next;
      });
    },
    [conversationId],
  );

  const theme = CHAT_THEMES.find((t) => t.id === appearance.theme) ?? CHAT_THEMES[0];
  const wallpaper = CHAT_WALLPAPERS.find((w) => w.id === appearance.wallpaper) ?? CHAT_WALLPAPERS[0];

  return {
    theme,
    wallpaper,
    setTheme: (id: ChatThemeId) => update({ theme: id }),
    setWallpaper: (id: ChatWallpaperId) => update({ wallpaper: id }),
  };
}
