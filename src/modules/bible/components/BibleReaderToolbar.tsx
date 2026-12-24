import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MaterialIcon } from '../../../components/ui';
import {
  ALL_BIBLE_BOOKS,
  BIBLE_TRANSLATIONS,
} from '../../../services/bibleService';
import type {
  BibleAudioTrack,
  BibleBookMeta,
  BibleTranslation,
} from '../../../types/domain';

interface BibleReaderToolbarProps {
  bookMeta: BibleBookMeta;
  chapterNumber: number;
  translation: BibleTranslation;
  fontSize: 'sm' | 'md' | 'lg';
  notesCount: number;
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
 * picker, the Bible version, and the reading / audio voice controls.
 */
export function BibleReaderToolbar({
  bookMeta,
  chapterNumber,
  translation,
  fontSize,
  notesCount,
  audioTracks,
  activeTrackId,
  speedLabel,
  onSelectBookChapter,
  onTranslationChange,
  onCycleFontSize,
  onTrackChange,
  onCycleSpeed,
}: BibleReaderToolbarProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [browseSlug, setBrowseSlug] = useState(bookMeta.slug);
  const pickerRef = useRef<HTMLDivElement | null>(null);
  const voiceRef = useRef<HTMLDivElement | null>(null);
  const bookListRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!pickerOpen && !voiceOpen) return;

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (pickerRef.current && !pickerRef.current.contains(target)) setPickerOpen(false);
      if (voiceRef.current && !voiceRef.current.contains(target)) setVoiceOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPickerOpen(false);
        setVoiceOpen(false);
      }
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [pickerOpen, voiceOpen]);

  const togglePicker = () => {
    setVoiceOpen(false);
    setBrowseSlug(bookMeta.slug);
    setPickerOpen((open) => {
      const next = !open;
      if (next) {
        // Bring the current book into view inside the scrollable book list.
        window.setTimeout(() => {
          bookListRef.current
            ?.querySelector<HTMLElement>('[aria-current="true"]')
            ?.scrollIntoView({ block: 'nearest' });
        }, 0);
      }
      return next;
    });
  };

  const browseBook = ALL_BIBLE_BOOKS.find((b) => b.slug === browseSlug) ?? bookMeta;
  const iconButtonClass =
    'inline-flex items-center justify-center w-10 h-10 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary';

  return (
    <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
      <div className="flex flex-wrap items-center gap-gutter-xs sm:gap-gutter-sm min-w-0">
        {/* Book + chapter picker */}
        <div className="relative min-w-0" ref={pickerRef}>
          <button
            type="button"
            onClick={togglePicker}
            aria-haspopup="dialog"
            aria-expanded={pickerOpen}
            aria-label={`Choose a Bible book and chapter (currently ${bookMeta.name} ${chapterNumber})`}
            className="inline-flex items-center gap-1.5 min-h-[42px] max-w-full px-2.5 py-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
          >
            <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
              {bookMeta.name}
            </span>
            <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {chapterNumber}
            </span>
            <MaterialIcon
              name="expand_more"
              size="md"
              className={`text-light-on-surface-variant dark:text-dark-on-surface-variant transition-transform duration-state-change ${
                pickerOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {pickerOpen && (
            <div
              role="dialog"
              aria-label="Bible books and chapters"
              className="glass-pop absolute left-0 top-[calc(100%+8px)] z-50 w-[min(92vw,520px)] rounded-xl border border-light-outline-variant dark:border-dark-outline-variant shadow-lg overflow-hidden"
            >
              <div className="px-3 py-2 border-b border-light-outline-variant dark:border-dark-outline-variant">
                <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Choose a book, then its chapter
                </p>
              </div>

              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
                <div
                  ref={bookListRef}
                  className="max-h-[52vh] overflow-y-auto border-r border-light-outline-variant dark:border-dark-outline-variant py-1"
                >
                  {ALL_BIBLE_BOOKS.map((book) => {
                    const isBrowsing = book.slug === browseBook.slug;
                    return (
                      <button
                        key={book.slug}
                        type="button"
                        onClick={() => setBrowseSlug(book.slug)}
                        aria-current={isBrowsing ? 'true' : undefined}
                        className={`w-full text-left px-3 min-h-[36px] font-label text-label-md truncate cursor-pointer transition-colors ${
                          isBrowsing
                            ? 'bg-light-secondary-container dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary font-semibold'
                            : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                        }`}
                      >
                        {book.name}
                      </button>
                    );
                  })}
                </div>

                <div className="max-h-[52vh] overflow-y-auto p-2">
                  <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-1 pb-1.5">
                    {browseBook.name} · {browseBook.chapters} chapters
                  </p>
                  <div className="grid grid-cols-4 gap-1">
                    {Array.from({ length: browseBook.chapters }, (_, i) => i + 1).map((ch) => {
                      const isCurrent = browseBook.slug === bookMeta.slug && ch === chapterNumber;
                      return (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => {
                            setPickerOpen(false);
                            onSelectBookChapter(browseBook.slug, ch);
                          }}
                          aria-current={isCurrent ? 'page' : undefined}
                          aria-label={`${browseBook.name} chapter ${ch}`}
                          className={`min-h-[36px] rounded-md border font-mono text-mono-sm tabular-nums cursor-pointer transition-colors ${
                            isCurrent
                              ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container border-transparent font-semibold'
                              : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
                          }`}
                        >
                          {ch}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <span
          aria-hidden="true"
          className="font-mono text-mono-md text-light-outline dark:text-dark-outline"
        >
          |
        </span>

        <select
          aria-label="Bible version"
          value={translation}
          onChange={(e) => onTranslationChange(e.target.value as BibleTranslation)}
          className="min-h-[42px] px-2 py-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
        >
          {BIBLE_TRANSLATIONS.map((t) => (
            <option key={t.code} value={t.code}>
              {t.code}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onCycleFontSize}
          aria-label={`Change reader text size (currently ${fontSize.toUpperCase()})`}
          title={`Text size: ${fontSize.toUpperCase()}`}
          className={iconButtonClass}
        >
          <MaterialIcon name="text_fields" size="md" />
        </button>

        <Link
          to="/learning/reading/plans"
          aria-label={`Reader notes (${notesCount})`}
          title={`Reader notes (${notesCount})`}
          className={`${iconButtonClass} relative`}
        >
          <MaterialIcon name="menu_book" size="md" />
          {notesCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container font-mono text-[10px] leading-[18px] text-center tabular-nums">
              {notesCount}
            </span>
          )}
        </Link>

        <div className="relative" ref={voiceRef}>
          <button
            type="button"
            onClick={() => {
              setPickerOpen(false);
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
      </div>
    </div>
  );
}
