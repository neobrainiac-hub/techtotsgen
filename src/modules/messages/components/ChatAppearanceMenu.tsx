import { useEffect, useRef, useState } from 'react';
import { MaterialIcon } from '../../../components/ui';
import {
  CHAT_THEMES,
  CHAT_WALLPAPERS,
  type ChatTheme,
  type ChatThemeId,
  type ChatWallpaperId,
} from '../chatAppearance';

interface ChatAppearanceMenuProps {
  theme: ChatTheme;
  wallpaper: { id: ChatWallpaperId };
  onSelectTheme: (id: ChatThemeId) => void;
  onSelectWallpaper: (id: ChatWallpaperId) => void;
}

export function ChatAppearanceMenu({
  theme,
  wallpaper,
  onSelectTheme,
  onSelectWallpaper,
}: ChatAppearanceMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        aria-label="Chat theme and wallpaper"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer"
      >
        <MaterialIcon name="palette" size="md" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Chat appearance"
          className="absolute right-0 top-full mt-2 z-50 w-[260px] p-3 rounded-2xl glass-panel-strong flex flex-col gap-3 text-light-on-surface dark:text-dark-on-surface"
        >
          <div className="flex flex-col gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Chat theme
            </span>
            <div className="grid grid-cols-5 gap-2">
              {CHAT_THEMES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  aria-label={`Theme ${item.label}`}
                  aria-pressed={theme.id === item.id}
                  onClick={() => onSelectTheme(item.id)}
                  className={`h-9 rounded-full border-2 cursor-pointer transition-transform active:scale-95 ${
                    theme.id === item.id
                      ? 'border-light-primary dark:border-dark-primary scale-105'
                      : 'border-white/70 dark:border-white/20'
                  }`}
                  style={{ background: item.swatch }}
                />
              ))}
            </div>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {theme.label}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Wallpaper
            </span>
            <div className="flex flex-wrap gap-2">
              {CHAT_WALLPAPERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={wallpaper.id === item.id}
                  onClick={() => onSelectWallpaper(item.id)}
                  className={`px-3 py-1.5 rounded-full border font-label text-label-md cursor-pointer transition-colors ${
                    wallpaper.id === item.id
                      ? 'bg-light-primary text-white border-transparent dark:bg-dark-primary-container'
                      : 'bg-white/60 dark:bg-white/5 border-white/70 dark:border-white/15 hover:bg-white dark:hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
