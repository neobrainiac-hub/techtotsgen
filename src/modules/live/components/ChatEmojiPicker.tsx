import { useEffect, useMemo, useRef, useState } from 'react';
import { MaterialIcon } from '../../../components/ui';
import type { CatalogEmoji, EmojiCategory } from '../../messages/emojiCatalog';

const RECENT_STORAGE_KEY = 'techtotsgen:recent-emojis';
const RECENT_LIMIT = 24;
const SEARCH_LIMIT = 96;

function readRecentEmojis(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function rememberEmoji(char: string): string[] {
  const next = [char, ...readRecentEmojis().filter((item) => item !== char)].slice(0, RECENT_LIMIT);
  try {
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Recent emojis are a convenience; storage may be unavailable.
  }
  return next;
}

interface ChatEmojiPickerProps {
  onSelect: (emoji: string) => void;
  disabled?: boolean;
}

export function ChatEmojiPicker({ onSelect, disabled = false }: ChatEmojiPickerProps) {
  const [open, setOpen] = useState(false);
  const [categories, setCategories] = useState<EmojiCategory[] | null>(null);
  const [activeCategory, setActiveCategory] = useState('smileys');
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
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

  // The full catalog is a large dataset, so it loads only when the picker opens.
  useEffect(() => {
    if (!open || categories) return;
    let active = true;
    void import('../../messages/emojiCatalog')
      .then((module) => {
        if (active) setCategories(module.EMOJI_CATEGORIES);
      })
      .catch(() => {
        if (active) setCategories([]);
      });
    return () => {
      active = false;
    };
  }, [open, categories]);

  useEffect(() => {
    if (!open) return;
    setRecent(readRecentEmojis());
  }, [open]);

  const searchResults = useMemo<CatalogEmoji[] | null>(() => {
    const term = query.trim().toLowerCase();
    if (!term || !categories) return null;
    const matches: CatalogEmoji[] = [];
    for (const category of categories) {
      for (const emoji of category.emojis) {
        if (`${emoji.name} ${emoji.keywords}`.toLowerCase().includes(term)) {
          matches.push(emoji);
          if (matches.length >= SEARCH_LIMIT) return matches;
        }
      }
    }
    return matches;
  }, [categories, query]);

  const visibleEmojis = useMemo<CatalogEmoji[]>(() => {
    if (searchResults) return searchResults;
    if (!categories) return [];
    const category = categories.find((item) => item.id === activeCategory) ?? categories[0];
    return category?.emojis ?? [];
  }, [activeCategory, categories, searchResults]);

  const handleSelect = (char: string) => {
    onSelect(char);
    setRecent(rememberEmoji(char));
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        aria-label="Add emoji"
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <MaterialIcon name="sentiment_satisfied" size="sm" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Pick an emoji"
          className="absolute bottom-full left-0 mb-2 z-40 w-[min(21rem,calc(100vw-1.5rem))] rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface shadow-xl flex flex-col overflow-hidden"
        >
          <div className="flex items-center gap-1.5 px-2 pt-2">
            <MaterialIcon
              name="search"
              size="sm"
              className="text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
            />
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search emojis..."
              aria-label="Search emojis"
              className="flex-1 min-w-0 h-9 px-2 rounded-lg bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-sm focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
            />
          </div>

          <div
            className="flex items-center gap-0.5 px-1.5 pt-1.5 overflow-x-auto no-scrollbar"
            role="tablist"
            aria-label="Emoji categories"
          >
            {recent.length > 0 && !query.trim() && (
              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === 'recent'}
                aria-label="Recently used emojis"
                onClick={() => setActiveCategory('recent')}
                className={`inline-flex items-center justify-center w-8 h-8 rounded-lg shrink-0 cursor-pointer transition-colors ${
                  activeCategory === 'recent'
                    ? 'bg-light-primary/15 dark:bg-dark-primary/25 text-light-primary dark:text-dark-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                }`}
              >
                <MaterialIcon name="history" size="sm" />
              </button>
            )}
            {(categories ?? []).map((category) => (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={!query.trim() && activeCategory === category.id}
                aria-label={`${category.label} emojis`}
                title={category.label}
                onClick={() => {
                  setQuery('');
                  setActiveCategory(category.id);
                }}
                className={`inline-flex items-center justify-center w-8 h-8 rounded-lg shrink-0 cursor-pointer transition-colors ${
                  !query.trim() && activeCategory === category.id
                    ? 'bg-light-primary/15 dark:bg-dark-primary/25 text-light-primary dark:text-dark-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                }`}
              >
                <MaterialIcon name={category.icon} size="sm" />
              </button>
            ))}
          </div>

          {!categories ? (
            <p className="px-3 py-6 text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Loading emojis...
            </p>
          ) : activeCategory === 'recent' && !query.trim() ? (
            <div className="grid grid-cols-8 gap-0.5 p-1.5 max-h-[13.5rem] overflow-y-auto">
              {recent.map((char) => (
                <button
                  key={char}
                  type="button"
                  aria-label={`Insert ${char}`}
                  onClick={() => handleSelect(char)}
                  className="h-9 w-full flex items-center justify-center rounded-lg text-xl leading-none hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
                >
                  {char}
                </button>
              ))}
            </div>
          ) : visibleEmojis.length === 0 ? (
            <p className="px-3 py-6 text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              No emoji matches “{query.trim()}”.
            </p>
          ) : (
            <div className="grid grid-cols-8 gap-0.5 p-1.5 max-h-[13.5rem] overflow-y-auto">
              {visibleEmojis.map((emoji) => (
                <button
                  key={`${emoji.char}-${emoji.name}`}
                  type="button"
                  aria-label={`Insert ${emoji.name}`}
                  title={emoji.name}
                  onClick={() => handleSelect(emoji.char)}
                  className="h-9 w-full flex items-center justify-center rounded-lg text-xl leading-none hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
                >
                  {emoji.char}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
