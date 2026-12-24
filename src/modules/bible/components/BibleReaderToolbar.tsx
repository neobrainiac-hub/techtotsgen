import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MaterialIcon } from '../../../components/ui';
import {
  ALL_BIBLE_BOOKS,
  BIBLE_TRANSLATIONS,
} from '../../../services/bibleService';
import type {
  BibleAudioTrack,
  BibleBookMeta,
  BibleHistoryEntry,
  BibleTranslation,
} from '../../../types/domain';

interface BibleReaderToolbarProps {
  bookMeta: BibleBookMeta;
  chapterNumber: number;
  translation: BibleTranslation;
  fontSize: 'sm' | 'md' | 'lg';
  notesCount: number;
  history: BibleHistoryEntry[];
  audioTracks: BibleAudioTrack[];
  activeTrackId: string | null;
  speedLabel: string;
  onSelectBookChapter: (bookSlug: string, chapter: number) => void;
  onTranslationChange: (translation: BibleTranslation) => void;
  onCycleFontSize: () => void;
  onTrackChange: (trackId: string) => void;
  onCycleSpeed: () => void;
}

/**
 * Reader controls that sit directly under the global bar: the book + chapter
 * picker joined with the Bible version in one pill, then the audio voice,
 * search and reader settings icons. The picker opens the full-screen
 * References sheet of books and chapters.
 */
export function BibleReaderToolbar({
  bookMeta,
  chapterNumber,
  translation,
  fontSize,
  notesCount,
  history,
  audioTracks,
  activeTrackId,
  speedLabel,
  onSelectBookChapter,
  onTranslationChange,
  onCycleFontSize,
  onTrackChange,
  onCycleSpeed,
}: BibleReaderToolbarProps) {
  const navigate = useNavigate();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [expandedSlug, setExpandedSlug] = useState<string | null>(bookMeta.slug);
  const [query, setQuery] = useState('');
  const [alphaSort, setAlphaSort] = useState(false);
  const [recentOnly, setRecentOnly] = useState(false);
  const voiceRef = useRef<HTMLDivElement | null>(null);
  const settingsRef = useRef<HTMLDivElement | null>(null);
  const expandedBookRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!voiceOpen && !settingsOpen) return;

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (voiceRef.current && !voiceRef.current.contains(target)) setVoiceOpen(false);
      if (settingsRef.current && !settingsRef.current.contains(target)) setSettingsOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setVoiceOpen(false);
        setSettingsOpen(false);
      }
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [voiceOpen, settingsOpen]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPickerOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [pickerOpen]);

  // Bring the expanded book into view when the sheet opens or a book expands.
  useEffect(() => {
    if (!pickerOpen || recentOnly) return;
    const frame = window.requestAnimationFrame(() => {
      expandedBookRef.current?.scrollIntoView({ block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pickerOpen, expandedSlug, recentOnly]);

  const openPicker = () => {
    setVoiceOpen(false);
    setSettingsOpen(false);
    setExpandedSlug(bookMeta.slug);
    setQuery('');
    setRecentOnly(false);
    setPickerOpen(true);
  };

  const readChaptersByBook = useMemo(() => {
    const map = new Map<string, Set<number>>();
    for (const entry of history) {
      const key = entry.bookName.toLowerCase();
      if (!map.has(key)) map.set(key, new Set());
      map.get(key)!.add(entry.chapter);
    }
    return map;
  }, [history]);

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = ALL_BIBLE_BOOKS.filter((book) => !q || book.name.toLowerCase().includes(q));
    return alphaSort
      ? [...list].sort((a, b) => a.name.localeCompare(b.name))
      : list;
  }, [alphaSort, query]);

  const recentEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    const seen = new Set<string>();
    return history.filter((entry) => {
      const key = `${entry.bookName.toLowerCase()}:${entry.chapter}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return !q || entry.bookName.toLowerCase().includes(q);
    });
  }, [history, query]);

  const iconButtonClass =
    'inline-flex items-center justify-center w-10 h-10 rounded-full text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary';

  return (
    <div className="flex items-center justify-between gap-2">
      {/* Book + chapter picker joined with the version in one pill */}
      <div className="flex items-center min-w-0 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container overflow-hidden">
        <button
          type="button"
          onClick={openPicker}
          aria-haspopup="dialog"
          aria-expanded={pickerOpen}
          aria-label={`Choose a Bible book and chapter (currently ${bookMeta.name} ${chapterNumber})`}
          className="min-w-0 px-3.5 min-h-[40px] font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
        >
          <span className="block truncate max-w-[42vw] sm:max-w-[240px]">
            {bookMeta.name} {chapterNumber}
          </span>
        </button>

        <span
          aria-hidden="true"
          className="self-stretch w-px bg-light-outline-variant dark:bg-dark-outline-variant"
        />

        <div className="relative flex items-center">
          <select
            aria-label="Bible version"
            value={translation}
            onChange={(e) => onTranslationChange(e.target.value as BibleTranslation)}
            className="appearance-none bg-transparent pl-3.5 pr-7 min-h-[40px] font-label text-label-lg text-light-on-surface dark:text-dark-on-surface cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
          >
            {BIBLE_TRANSLATIONS.map((t) => (
              <option key={t.code} value={t.code}>
                {t.code}
              </option>
            ))}
          </select>
          <MaterialIcon
            name="expand_more"
            size="sm"
            className="pointer-events-none absolute right-2 text-light-on-surface-variant dark:text-dark-on-surface-variant"
          />
        </div>
      </div>

      <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
        <div className="relative" ref={voiceRef}>
          <button
            type="button"
            onClick={() => {
              setSettingsOpen(false);
              setVoiceOpen((open) => !open);
            }}
            aria-haspopup="menu"
            aria-expanded={voiceOpen}
            aria-label="Change the audio voice"
            title="Audio voice"
            className={iconButtonClass}
          >
            <MaterialIcon name="headphones" size="md" />
          </button>

          {voiceOpen && (
            <div
              role="menu"
              aria-label="Audio voice and speed"
              className="glass-pop absolute right-0 top-[calc(100%+8px)] z-50 w-64 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant shadow-lg overflow-hidden"
            >
              <div className="px-3 py-2 border-b border-light-outline-variant dark:border-dark-outline-variant">
                <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Audio voice
                </p>
              </div>

              <div className="py-1">
                {audioTracks.length === 0 ? (
                  <p className="px-3 py-2 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    No narrator available for this chapter.
                  </p>
                ) : (
                  audioTracks.map((track) => {
                    const isActive = track.id === activeTrackId;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={isActive}
                        onClick={() => {
                          setVoiceOpen(false);
                          onTrackChange(track.id);
                        }}
                        className="w-full flex items-center gap-2 px-3 min-h-[40px] font-label text-label-md text-left text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer"
                      >
                        <MaterialIcon
                          name={isActive ? 'radio_button_checked' : 'radio_button_unchecked'}
                          size="md"
                          className={
                            isActive
                              ? 'text-light-primary dark:text-dark-primary'
                              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                          }
                        />
                        <span className="truncate">{track.label}</span>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="border-t border-light-outline-variant dark:border-dark-outline-variant p-2">
                <button
                  type="button"
                  role="menuitem"
                  onClick={onCycleSpeed}
                  className="w-full flex items-center justify-between gap-2 px-2 min-h-[40px] rounded-lg font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer"
                >
                  <span>Playback speed</span>
                  <span className="font-mono text-mono-sm tabular-nums text-light-primary dark:text-dark-primary">
                    {speedLabel}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => navigate('/explore/search')}
          aria-label="Search"
          title="Search"
          className={iconButtonClass}
        >
          <MaterialIcon name="search" size="md" />
        </button>

        <div className="relative" ref={settingsRef}>
          <button
            type="button"
            onClick={() => {
              setVoiceOpen(false);
              setSettingsOpen((open) => !open);
            }}
            aria-haspopup="menu"
            aria-expanded={settingsOpen}
            aria-label="Reader settings"
            title="Reader settings"
            className={iconButtonClass}
          >
            <MaterialIcon name="settings" size="md" />
          </button>

          {settingsOpen && (
            <div
              role="menu"
              aria-label="Reader settings"
              className="glass-pop absolute right-0 top-[calc(100%+8px)] z-50 w-64 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant shadow-lg overflow-hidden py-1"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setSettingsOpen(false);
                  onCycleFontSize();
                }}
                className="w-full flex items-center justify-between gap-2 px-3 min-h-[44px] font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <MaterialIcon name="text_fields" size="md" />
                  Text size
                </span>
                <span className="font-mono text-mono-sm tabular-nums text-light-primary dark:text-dark-primary">
                  {fontSize.toUpperCase()}
                </span>
              </button>
              <Link
                to="/learning/reading/plans"
                role="menuitem"
                onClick={() => setSettingsOpen(false)}
                className="w-full flex items-center justify-between gap-2 px-3 min-h-[44px] font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors"
              >
                <span className="flex items-center gap-2">
                  <MaterialIcon name="menu_book" size="md" />
                  Reader notes
                </span>
                <span className="font-mono text-mono-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {notesCount}
                </span>
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Full-screen References sheet: books, then their chapters */}
      {pickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="References"
          className="fixed inset-0 z-[70] bg-light-background dark:bg-dark-background flex flex-col"
        >
          <div className="mx-auto w-full max-w-2xl flex-1 min-h-0 flex flex-col">
            <header className="flex items-center gap-1 px-2 h-14 shrink-0">
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="Close references"
                className={iconButtonClass}
              >
                <MaterialIcon name="arrow_back" size="md" />
              </button>
              <h2 className="flex-1 min-w-0 font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                References
              </h2>
              <button
                type="button"
                onClick={() => setAlphaSort((v) => !v)}
                aria-pressed={alphaSort}
                aria-label="Sort books A to Z"
                title="Sort A–Z"
                className={`${iconButtonClass} ${
                  alphaSort ? 'text-light-primary dark:text-dark-primary' : ''
                }`}
              >
                <MaterialIcon name="sort_by_alpha" size="md" />
              </button>
              <button
                type="button"
                onClick={() => setRecentOnly((v) => !v)}
                aria-pressed={recentOnly}
                aria-label="Show recently read chapters"
                title="Recent"
                className={`${iconButtonClass} ${
                  recentOnly ? 'text-light-primary dark:text-dark-primary' : ''
                }`}
              >
                <MaterialIcon name="history" size="md" />
              </button>
            </header>

            <div className="px-4 pb-3 shrink-0">
              <div className="flex items-center gap-2 min-h-[46px] px-4 rounded-full bg-light-surface-container dark:bg-dark-surface-container">
                <MaterialIcon
                  name="search"
                  size="md"
                  className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search"
                  aria-label="Search books"
                  className="flex-1 min-w-0 bg-transparent font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-10">
              {recentOnly ? (
                recentEntries.length === 0 ? (
                  <p className="pt-4 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    No reading history yet.
                  </p>
                ) : (
                  <div className="flex flex-col">
                    {recentEntries.map((entry) => {
                      const book = ALL_BIBLE_BOOKS.find(
                        (b) => b.name.toLowerCase() === entry.bookName.toLowerCase(),
                      );
                      if (!book) return null;
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            setPickerOpen(false);
                            onSelectBookChapter(book.slug, entry.chapter);
                          }}
                          className="w-full flex items-center justify-between gap-2 py-3 text-left border-b border-light-outline-variant dark:border-dark-outline-variant cursor-pointer"
                        >
                          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                            {book.name} {entry.chapter}
                          </span>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {entry.translation}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )
              ) : filteredBooks.length === 0 ? (
                <p className="pt-4 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No books match “{query.trim()}”.
                </p>
              ) : (
                filteredBooks.map((book) => {
                  const isExpanded = expandedSlug === book.slug;
                  const readCount = readChaptersByBook.get(book.name.toLowerCase())?.size ?? 0;
                  return (
                    <div
                      key={book.slug}
                      ref={isExpanded ? expandedBookRef : undefined}
                      className={isExpanded ? 'scroll-mt-2' : undefined}
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedSlug(isExpanded ? null : book.slug)}
                        aria-expanded={isExpanded}
                        className="w-full flex items-center justify-between gap-2 py-3 text-left cursor-pointer"
                      >
                        <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                          {book.name}
                        </span>
                        {isExpanded && (
                          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {Math.min(readCount, book.chapters)} of {book.chapters}
                          </span>
                        )}
                      </button>
                      {isExpanded && (
                        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 pb-4">
                          {Array.from({ length: book.chapters }, (_, i) => i + 1).map((ch) => {
                            const isCurrent = book.slug === bookMeta.slug && ch === chapterNumber;
                            const isRead =
                              readChaptersByBook.get(book.name.toLowerCase())?.has(ch) ?? false;
                            return (
                              <button
                                key={ch}
                                type="button"
                                onClick={() => {
                                  setPickerOpen(false);
                                  onSelectBookChapter(book.slug, ch);
                                }}
                                aria-current={isCurrent ? 'page' : undefined}
                                aria-label={`${book.name} chapter ${ch}`}
                                className={`aspect-square min-h-[46px] rounded-xl font-title text-title-md tabular-nums cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary ${
                                  isCurrent
                                    ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container font-semibold'
                                    : isRead
                                      ? 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-surface dark:text-dark-on-surface'
                                      : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                                }`}
                              >
                                {ch}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
