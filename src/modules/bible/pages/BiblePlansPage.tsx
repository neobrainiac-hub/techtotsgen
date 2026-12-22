import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  MaterialIcon,
  Tabs,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import {
  computeBibleStudyStats,
  deleteBibleNote,
  fetchBibleBookmarks,
  fetchBibleHistory,
  fetchBibleNotes,
  fetchBiblePlans,
  findBibleBook,
  joinOrAdvanceBiblePlan,
  removeBibleBookmark,
} from '../../../services/bibleService';
import type {
  BibleBookmark,
  BibleHistoryEntry,
  BibleNote,
  BibleReadingPlan,
} from '../../../types/domain';

function formatShortTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  }) +
    ' · ' +
    date.toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
}

export function BiblePlansPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'plans' | 'bookmarks' | 'history'>('plans');
  const [plans, setPlans] = useState<BibleReadingPlan[]>([]);
  const [bookmarks, setBookmarks] = useState<BibleBookmark[]>([]);
  const [notes, setNotes] = useState<BibleNote[]>([]);
  const [history, setHistory] = useState<BibleHistoryEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setErrorMsg(null);
    Promise.all([
      fetchBiblePlans(user?.id),
      fetchBibleBookmarks(user?.id),
      fetchBibleNotes(user?.id),
      fetchBibleHistory(user?.id),
    ])
      .then(([plansRes, bmRes, notesRes, histRes]) => {
        if (!active) return;
        setPlans(plansRes);
        setBookmarks(bmRes);
        setNotes(notesRes);
        setHistory(histRes);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load Bible plans and notes.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const stats = useMemo(
    () => computeBibleStudyStats(history, notes, plans),
    [history, notes, plans],
  );

  const handleJoinOrAdvancePlan = async (plan: BibleReadingPlan, completeCurrentDay: boolean) => {
    setBusyPlanId(plan.id);
    setErrorMsg(null);
    try {
      const updated = await joinOrAdvanceBiblePlan(
        user?.id,
        plan,
        completeCurrentDay ? plan.progress?.currentDay ?? 1 : undefined,
      );
      setPlans(updated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update reading plan progress.');
    } finally {
      setBusyPlanId(null);
    }
  };

  const handleRemoveBookmark = async (bookmarkId: string) => {
    try {
      const updated = await removeBibleBookmark(user?.id, bookmarkId);
      setBookmarks(updated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not remove bookmark.');
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    try {
      await deleteBibleNote(user?.id, noteId);
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete note.');
    }
  };

  return (
    <AppShell
      title="Reading plans & notes"
      primaryAction={
        <Link to="/learning/reading/john/15">
          <Button variant="primary" size="sm">
            <MaterialIcon name="menu_book" size="sm" />
            <span className="hidden sm:inline">Open Reader</span>
            <span className="sm:hidden">Reader</span>
          </Button>
        </Link>
      }
    >
      <div className="flex flex-col gap-gutter-lg max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <Link
            to="/learning/reading"
            className="inline-flex items-center gap-1.5 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
          >
            <MaterialIcon name="arrow_back" size="sm" />
            <span>Back to 66-Book Bible Hub</span>
          </Link>
        </div>

        <Tabs
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as 'plans' | 'bookmarks' | 'history')}
          items={[
            { id: 'plans', label: 'Reading Plans', count: plans.length },
            {
              id: 'bookmarks',
              label: 'Bookmarks & Notes',
              count: bookmarks.length + notes.length,
            },
            { id: 'history', label: 'Reading History', count: history.length },
          ]}
        />

        {errorMsg && <ErrorBanner title="Could not update study data" message={errorMsg} />}

        {isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <>
            {activeTab === 'plans' && (
              <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
                {plans.map((plan) => {
                  const isJoined = plan.progress !== null;
                  const completedCount = plan.progress?.completedDays.length ?? 0;
                  const percent = Math.min(
                    100,
                    Math.round((completedCount / Math.max(1, plan.totalDays)) * 100),
                  );
                  const currentDay = plan.progress?.currentDay ?? 1;
                  const readingForDay =
                    plan.dailyReadings.find((r) => r.day === currentDay) ??
                    plan.dailyReadings[0] ?? {
                      day: currentDay,
                      book: 'John',
                      chapter: 15,
                      summary: plan.description,
                    };
                  const bookMeta = findBibleBook(readingForDay.book);

                  return (
                    <Card
                      key={plan.id}
                      surface="low"
                      className="flex flex-col justify-between gap-gutter-md"
                    >
                      <div className="flex flex-col gap-gutter-sm">
                        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                          <Badge variant={isJoined ? 'success' : 'neutral'}>
                            {isJoined
                              ? `Active · Day ${currentDay} of ${plan.totalDays}`
                              : `${plan.totalDays}-Day Plan`}
                          </Badge>
                          <span className="font-mono text-mono-sm tabular-nums text-light-primary dark:text-dark-primary">
                            {isJoined
                              ? `${percent}%`
                              : `${plan.participantsCount.toLocaleString()} joined`}
                          </span>
                        </div>

                        <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                          {plan.title}
                        </h2>
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {isJoined
                            ? `Day ${currentDay} reading: ${bookMeta.name} ${readingForDay.chapter} — ${readingForDay.summary}`
                            : plan.description}
                        </p>

                        {isJoined && (
                          <div className="w-full h-1.5 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest overflow-hidden">
                            <div
                              className="h-full rounded-full bg-light-primary dark:bg-dark-primary-container transition-all duration-300"
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                        <div className="flex flex-wrap items-center gap-gutter-sm">
                          <Link to={`/learning/reading/${bookMeta.slug}/${readingForDay.chapter}`}>
                            <Button variant={isJoined ? 'primary' : 'secondary'} size="sm">
                              {isJoined ? `Read Day ${currentDay}` : 'Preview Day 1'}
                            </Button>
                          </Link>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={busyPlanId === plan.id}
                            onClick={() => handleJoinOrAdvancePlan(plan, isJoined)}
                          >
                            {isJoined ? `Complete Day ${currentDay}` : 'Start plan'}
                          </Button>
                        </div>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {plan.minutesPerDay} min/day
                        </span>
                      </div>
                    </Card>
                  );
                })}
              </section>
            )}

            {activeTab === 'bookmarks' && (
              <section className="flex flex-col gap-gutter-lg">
                {bookmarks.length === 0 && notes.length === 0 ? (
                  <EmptyState
                    icon="bookmark_border"
                    title="No bookmarks or notes saved yet"
                    description="Open any Bible chapter to highlight verses, save bookmarks, or write study notes."
                    action={
                      <Link to="/learning/reading/john/15">
                        <Button variant="primary">Open John 15</Button>
                      </Link>
                    }
                  />
                ) : (
                  <>
                    <div className="flex flex-col gap-gutter-sm">
                      <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        Saved Verses &amp; Bookmarks ({bookmarks.length})
                      </h2>
                      {bookmarks.length === 0 ? (
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Click any verse in the reader to save a bookmark.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                          {bookmarks.map((bm) => {
                            const book = findBibleBook(bm.bookName);
                            return (
                              <Card key={bm.id} surface="low" className="flex flex-col gap-gutter-sm">
                                <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                                  <Link
                                    to={`/learning/reading/${book.slug}/${bm.chapter}`}
                                    className="font-mono text-mono-sm text-light-primary dark:text-dark-primary hover:underline"
                                  >
                                    {bm.bookName} {bm.chapter}
                                    {bm.verse ? `:${bm.verse}` : ''} · {bm.translation}
                                  </Link>
                                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                    {formatShortTimestamp(bm.createdAt)}
                                  </span>
                                </div>
                                <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface break-words">
                                  {bm.excerpt}
                                </p>
                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                  <Link
                                    to={`/learning/reading/${book.slug}/${bm.chapter}`}
                                    className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
                                  >
                                    Open chapter
                                  </Link>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleRemoveBookmark(bm.id)}
                                  >
                                    Remove
                                  </Button>
                                </div>
                              </Card>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col gap-gutter-sm">
                      <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        Personal Study Notes ({notes.length})
                      </h2>
                      {notes.length === 0 ? (
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          No study notes recorded yet.
                        </p>
                      ) : (
                        <div className="flex flex-col gap-gutter-sm">
                          {notes.map((note) => {
                            const book = findBibleBook(note.bookName);
                            return (
                              <Card key={note.id} surface="low" className="flex flex-col gap-gutter-xs">
                                <div className="flex flex-wrap items-center justify-between gap-gutter-xs sm:gap-gutter-sm">
                                  <Link
                                    to={`/learning/reading/${book.slug}/${note.chapter}`}
                                    className="font-mono text-mono-sm text-light-primary dark:text-dark-primary hover:underline"
                                  >
                                    {note.bookName} {note.chapter}
                                    {note.verse ? `:${note.verse}` : ''}
                                  </Link>
                                  <div className="flex flex-wrap items-center gap-gutter-xs sm:gap-gutter-sm">
                                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                      {formatShortTimestamp(note.createdAt)}
                                    </span>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => handleDeleteNote(note.id)}
                                    >
                                      Delete
                                    </Button>
                                  </div>
                                </div>
                                <p className="p-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-sm text-light-on-surface dark:text-dark-on-surface break-words">
                                  {note.noteText}
                                </p>
                              </Card>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </section>
            )}

            {activeTab === 'history' && (
              <section className="flex flex-col gap-gutter-md">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                  <Card surface="low">
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                      Chapters completed
                    </span>
                    <span className="font-headline text-headline-md tabular-nums text-light-on-surface dark:text-dark-on-surface">
                      {stats.uniqueChaptersCount} / 1,189
                    </span>
                  </Card>
                  <Card surface="low">
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                      Current streak
                    </span>
                    <span className="font-headline text-headline-md text-light-success dark:text-dark-success tabular-nums">
                      {stats.streakDays} {stats.streakDays === 1 ? 'day' : 'days'}
                    </span>
                  </Card>
                  <Card surface="low">
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                      Saved notes
                    </span>
                    <span className="font-headline text-headline-md tabular-nums text-light-on-surface dark:text-dark-on-surface">
                      {stats.notesCount}
                    </span>
                  </Card>
                </div>

                <Card surface="low" className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {history.length === 0 ? (
                    <p className="py-gutter-sm font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Your recently opened chapters will appear here automatically.
                    </p>
                  ) : (
                    history.map((entry) => {
                      const book = findBibleBook(entry.bookName);
                      return (
                        <div
                          key={entry.id}
                          className="py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-xs sm:gap-gutter-sm"
                        >
                          <Link
                            to={`/learning/reading/${book.slug}/${entry.chapter}`}
                            className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:text-light-primary dark:hover:text-dark-primary"
                          >
                            {entry.bookName} {entry.chapter} · {entry.translation}
                          </Link>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {formatShortTimestamp(entry.readAt)}
                          </span>
                        </div>
                      );
                    })
                  )}
                </Card>
              </section>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
