import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Badge,
  Button,
  Card,
  ErrorBanner,
  LoadingSkeleton,
  MaterialIcon,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { isNetworkError } from '../../../lib/network';
import { formatAuthError } from '../../../services/authService';
import {
  ALL_BIBLE_BOOKS,
  computeBibleStudyStats,
  DAILY_VERSE,
  type DailyVerseHighlight,
  fetchBibleBookmarks,
  fetchBibleHistory,
  fetchBibleNotes,
  fetchBiblePlans,
  fetchDailyVerseData,
  findBibleBook,
  NEW_TESTAMENT_BOOKS,
  OLD_TESTAMENT_BOOKS,
  toggleBibleBookmark,
} from '../../../services/bibleService';
import type {
  BibleBookMeta,
  BibleBookmark,
  BibleHistoryEntry,
  BibleReadingPlan,
} from '../../../types/domain';

export function BibleHubPage() {
  const { user } = useAuth();
  const [testament, setTestament] = useState<'old' | 'new'>('old');
  const [selectedBook, setSelectedBook] = useState<BibleBookMeta>(OLD_TESTAMENT_BOOKS[0]);
  const [searchQuery, setSearchQuery] = useState('');

  const [dailyVerse, setDailyVerse] = useState<DailyVerseHighlight>(DAILY_VERSE);
  const [isPlayingDailyAudio, setIsPlayingDailyAudio] = useState(false);
  const dailyAudioRef = useRef<HTMLAudioElement | null>(null);

  const [plans, setPlans] = useState<BibleReadingPlan[]>([]);
  const [bookmarks, setBookmarks] = useState<BibleBookmark[]>([]);
  const [history, setHistory] = useState<BibleHistoryEntry[]>([]);
  const [notesCount, setNotesCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSavingDaily, setIsSavingDaily] = useState(false);

  useEffect(() => {
    return () => {
      if (dailyAudioRef.current) {
        dailyAudioRef.current.pause();
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setErrorMsg(null);
    Promise.all([
      fetchBiblePlans(user?.id),
      fetchBibleBookmarks(user?.id),
      fetchBibleHistory(user?.id),
      fetchBibleNotes(user?.id),
      fetchDailyVerseData(),
    ])
      .then(([plansRes, bookmarksRes, historyRes, notesRes, dailyRes]) => {
        if (!active) return;
        setPlans(plansRes);
        setBookmarks(bookmarksRes);
        setHistory(historyRes);
        setNotesCount(notesRes.length);
        setDailyVerse(dailyRes);
      })
      .catch((err) => {
        if (!active) return;
        // A lost connection keeps the page usable with the offline verse cache.
        setErrorMsg(isNetworkError(err) ? null : err instanceof Error ? err.message : 'Unable to load Bible library.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const isDailySaved = useMemo(
    () =>
      bookmarks.some(
        (b) =>
          b.bookName.toLowerCase() === dailyVerse.bookName.toLowerCase() &&
          b.chapter === dailyVerse.chapter &&
          b.verse === dailyVerse.verseStart,
      ),
    [bookmarks, dailyVerse.bookName, dailyVerse.chapter, dailyVerse.verseStart],
  );

  const stats = useMemo(() => {
    const computed = computeBibleStudyStats(history, [], plans);
    return {
      ...computed,
      notesCount,
    };
  }, [history, notesCount, plans]);

  const resumeEntry = history[0] ?? null;
  const resumeBook = findBibleBook(resumeEntry?.bookName ?? 'John');
  const resumeChapter = resumeEntry?.chapter ?? 15;

  const activePlan = stats.activePlan;
  const planPercent = activePlan?.progress
    ? Math.min(
        100,
        Math.round((activePlan.progress.completedDays.length / activePlan.totalDays) * 100),
      )
    : 0;

  const visibleBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return ALL_BIBLE_BOOKS.filter(
        (b) => b.name.toLowerCase().includes(q) || b.subtitle.toLowerCase().includes(q),
      );
    }
    return testament === 'old' ? OLD_TESTAMENT_BOOKS : NEW_TESTAMENT_BOOKS;
  }, [searchQuery, testament]);

  const handleToggleDailyBookmark = async () => {
    setIsSavingDaily(true);
    setErrorMsg(null);
    try {
      const res = await toggleBibleBookmark(user?.id, {
        bookName: dailyVerse.bookName,
        chapter: dailyVerse.chapter,
        verse: dailyVerse.verseStart,
        translation: dailyVerse.translation,
        excerpt: dailyVerse.text,
      });
      setBookmarks(res.bookmarks);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setIsSavingDaily(false);
    }
  };

  const handleToggleDailyAudio = async () => {
    const audioEl = dailyAudioRef.current;
    if (!audioEl || !dailyVerse.audioUrl) return;
    if (isPlayingDailyAudio) {
      audioEl.pause();
      setIsPlayingDailyAudio(false);
      return;
    }
    try {
      await audioEl.play();
      setIsPlayingDailyAudio(true);
    } catch {
      setIsPlayingDailyAudio(false);
    }
  };

  const handleSwitchTestament = (next: 'old' | 'new') => {
    setTestament(next);
    setSelectedBook(next === 'old' ? OLD_TESTAMENT_BOOKS[0] : NEW_TESTAMENT_BOOKS[0]);
  };

  return (
    <AppShell
      title="Reading"
      primaryAction={
        <Link to="/learning/reading/plans">
          <Button variant="secondary" size="sm">
            <MaterialIcon name="bookmark" size="sm" />
            <span className="hidden sm:inline">Plans &amp; Notes</span>
            <span className="sm:hidden">Plans</span>
          </Button>
        </Link>
      }
    >
      <div className="flex flex-col gap-gutter-lg max-w-6xl">
        <audio
          ref={dailyAudioRef}
          src={dailyVerse.audioUrl ?? undefined}
          preload="none"
          onEnded={() => setIsPlayingDailyAudio(false)}
          onPause={() => setIsPlayingDailyAudio(false)}
        />

        {errorMsg && <ErrorBanner title="Bible Hub unavailable" message={errorMsg} />}

        {isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <>
            {/* Top Grid: Verse of the Day + Continue Reading */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-stretch">
              <Card
                surface="low"
                className="lg:col-span-2 flex flex-col justify-between gap-gutter-md"
              >
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <Badge variant="neutral">Verse of the Day · {dailyVerse.translation}</Badge>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {dailyVerse.reference}
                  </span>
                </div>

                <blockquote className="font-headline text-headline-sm md:text-headline-md text-light-on-surface dark:text-dark-on-surface text-pretty">
                  “{dailyVerse.text}”
                </blockquote>

                <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <Link to={`/learning/reading/${dailyVerse.bookSlug}/${dailyVerse.chapter}`}>
                      <Button variant="primary">Read {dailyVerse.bookName} {dailyVerse.chapter}</Button>
                    </Link>
                    {dailyVerse.audioUrl && (
                      <Button
                        variant="secondary"
                        onClick={() => void handleToggleDailyAudio()}
                      >
                        <MaterialIcon
                          name={isPlayingDailyAudio ? 'pause' : 'volume_up'}
                          size="sm"
                        />
                        <span>{isPlayingDailyAudio ? 'Pause Audio' : 'Listen'}</span>
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      disabled={isSavingDaily}
                      onClick={handleToggleDailyBookmark}
                    >
                      <MaterialIcon
                        name={isDailySaved ? 'bookmark' : 'bookmark_border'}
                        size="sm"
                      />
                      <span>{isDailySaved ? 'Saved' : 'Save'}</span>
                    </Button>
                  </div>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {dailyVerse.audioLabel ? `${dailyVerse.audioLabel} · Live Audio` : 'Online Scripture'}
                  </span>
                </div>
              </Card>

              <Card surface="low" className="flex flex-col justify-between gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between gap-gutter-xs">
                    <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                      Continue reading
                    </span>
                    <span className="font-mono text-mono-sm text-light-success dark:text-dark-success tabular-nums">
                      {stats.streakDays}-day streak
                    </span>
                  </div>
                  <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                    {resumeBook.name} · Chapter {resumeChapter}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {resumeBook.subtitle} · {stats.notesCount} study notes saved
                  </p>
                </div>

                {activePlan && (
                  <div className="flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        Plan: {activePlan.title}
                      </span>
                      <span className="font-mono text-mono-sm tabular-nums text-light-on-surface dark:text-dark-on-surface">
                        {planPercent}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest overflow-hidden">
                      <div
                        className="h-full rounded-full bg-light-primary dark:bg-dark-primary-container transition-all duration-300"
                        style={{ width: `${planPercent}%` }}
                      />
                    </div>
                  </div>
                )}

                <Link to={`/learning/reading/${resumeBook.slug}/${resumeChapter}`}>
                  <Button variant="secondary" className="w-full justify-center">
                    Resume {resumeBook.name} {resumeChapter}
                  </Button>
                </Link>
              </Card>
            </div>

            {/* 66-Book Bible Structure */}
            <Card surface="low" className="flex flex-col gap-gutter-md">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
                <div>
                  <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                    66 Books of the Bible
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Select a book to browse chapters or jump directly into focused reading.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
                  <div className="relative">
                    <MaterialIcon
                      name="search"
                      size="md"
                      className="text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter books..."
                      aria-label="Filter Bible books"
                      className="w-full sm:w-52 min-h-[44px] md:min-h-[40px] pl-9 pr-3 py-1.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-xs font-body text-base md:text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
                    />
                  </div>

                  <div
                    role="tablist"
                    aria-label="Testament filter"
                    className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto items-center gap-1 p-1 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={testament === 'old' && !searchQuery.trim()}
                      onClick={() => handleSwitchTestament('old')}
                      className={`min-h-[38px] px-gutter-sm py-1 rounded-md font-label text-label-md whitespace-nowrap cursor-pointer transition-colors ${
                        testament === 'old'
                          ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container shadow-xs'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                      }`}
                    >
                      Old (39)
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={testament === 'new' && !searchQuery.trim()}
                      onClick={() => handleSwitchTestament('new')}
                      className={`min-h-[38px] px-gutter-sm py-1 rounded-md font-label text-label-md whitespace-nowrap cursor-pointer transition-colors ${
                        testament === 'new'
                          ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container shadow-xs'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                      }`}
                    >
                      New (27)
                    </button>
                  </div>
                </div>
              </div>

              {visibleBooks.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-gutter-md">
                  No books matched “{searchQuery}”.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-gutter-sm">
                  {visibleBooks.map((book) => {
                    const isActive = book.slug === selectedBook.slug;
                    return (
                      <button
                        key={book.slug}
                        type="button"
                        onClick={() => setSelectedBook(book)}
                        className={`px-gutter-sm py-2 rounded-lg border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          isActive
                            ? 'border-light-primary dark:border-dark-primary bg-light-primary-container/50 dark:bg-dark-secondary-container/70 text-light-on-surface dark:text-dark-on-surface'
                            : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
                        }`}
                      >
                        <span className="font-label text-label-md truncate">{book.name}</span>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                          {book.chapters}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Chapter Selector Drawer */}
              <div className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <div>
                    <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {selectedBook.name} · {selectedBook.chapters}{' '}
                      {selectedBook.chapters === 1 ? 'chapter' : 'chapters'}
                    </h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {selectedBook.subtitle}
                    </p>
                  </div>
                  <Link
                    to={`/learning/reading/${selectedBook.slug}/1`}
                    className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
                  >
                    Open Chapter 1
                  </Link>
                </div>

                <div className="grid grid-cols-5 sm:grid-cols-10 md:grid-cols-12 gap-1.5 max-h-64 overflow-y-auto pr-1">
                  {Array.from({ length: selectedBook.chapters }, (_, i) => i + 1).map((ch) => (
                    <Link
                      key={ch}
                      to={`/learning/reading/${selectedBook.slug}/${ch}`}
                      className="min-h-[40px] flex items-center justify-center py-1.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary text-center font-mono text-mono-sm tabular-nums text-light-on-surface dark:text-dark-on-surface transition-colors"
                    >
                      {ch}
                    </Link>
                  ))}
                </div>
              </div>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
