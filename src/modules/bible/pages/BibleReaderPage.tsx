import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import { BibleAudioFab } from '../components/BibleAudioFab';
import { BibleReaderToolbar } from '../components/BibleReaderToolbar';
import {
  Button,
  Card,
  ErrorBanner,
  LoadingSkeleton,
  MaterialIcon,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { executeWithRollback } from '../../../lib/optimistic';
import { formatAuthError } from '../../../services/authService';
import {
  createBibleNote,
  deleteBibleNote,
  fetchBibleBookmarks,
  fetchBibleChapterPassage,
  fetchBibleNotes,
  findBibleBook,
  getSavedReaderFontSize,
  logBibleChapterHistory,
  saveReaderFontSizePreference,
  toggleBibleBookmark,
} from '../../../services/bibleService';
import type {
  BibleBookmark,
  BibleChapterPassage,
  BibleNote,
  BibleTranslation,
} from '../../../types/domain';

const SPEED_OPTIONS = [1.0, 1.25, 1.5, 0.85] as const;

export function BibleReaderPage() {
  const navigate = useNavigate();
  const { book: bookParam = 'john', chapter: chapterParam = '15' } = useParams();
  const { user, preferences, refreshProfile } = useAuth();

  const bookMeta = useMemo(() => findBibleBook(bookParam), [bookParam]);
  const chapterNumber = useMemo(() => {
    const parsed = Number.parseInt(chapterParam, 10);
    if (Number.isNaN(parsed)) return 1;
    return Math.max(1, Math.min(bookMeta.chapters, parsed));
  }, [bookMeta.chapters, chapterParam]);

  const [translation, setTranslation] = useState<BibleTranslation>('BSB');
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>(() =>
    getSavedReaderFontSize(preferences?.readerFontSize),
  );
  const [passage, setPassage] = useState<BibleChapterPassage | null>(null);
  const [bookmarks, setBookmarks] = useState<BibleBookmark[]>([]);
  const [notes, setNotes] = useState<BibleNote[]>([]);
  const [selectedVerse, setSelectedVerse] = useState<number | null>(null);
  const [noteVerse, setNoteVerse] = useState<string>('');
  const [noteText, setNoteText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Real online Audio Bible MP3 state (+ graceful offline Web Speech fallback)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speechFallbackTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [selectedTrackId, setSelectedTrackId] = useState<string>('hays');
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [isAudioBuffering, setIsAudioBuffering] = useState(false);
  const [audioRateIdx, setAudioRateIdx] = useState(0);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [usingSpeechFallback, setUsingSpeechFallback] = useState(false);
  const [activeAudioVerseIdx, setActiveAudioVerseIdx] = useState(0);

  useEffect(() => {
    if (preferences?.readerFontSize) {
      setFontSize(preferences.readerFontSize);
    }
  }, [preferences?.readerFontSize]);

  const stopSpeechFallback = () => {
    setUsingSpeechFallback(false);
    if (speechFallbackTimerRef.current !== null) {
      window.clearInterval(speechFallbackTimerRef.current);
      speechFallbackTimerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const stopAllAudio = () => {
    setIsPlayingAudio(false);
    setIsAudioBuffering(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setAudioCurrentTime(0);
    stopSpeechFallback();
  };

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      stopSpeechFallback();
    };
  }, []);

  useEffect(() => {
    let active = true;
    stopAllAudio();
    setAudioDuration(0);
    setAudioNotice(null);
    setActiveAudioVerseIdx(0);
    setSelectedVerse(null);
    setIsLoading(true);
    setErrorMsg(null);

    Promise.all([
      fetchBibleChapterPassage(bookMeta.slug, chapterNumber, translation),
      fetchBibleBookmarks(user?.id),
      fetchBibleNotes(user?.id, bookMeta.name, chapterNumber),
      logBibleChapterHistory(user?.id, bookMeta.name, chapterNumber, translation),
    ])
      .then(([passageRes, bmRes, notesRes]) => {
        if (!active) return;
        setPassage(passageRes);
        setBookmarks(bmRes);
        setNotes(notesRes);
        if (passageRes.audioTracks.length > 0) {
          const matching = passageRes.audioTracks.find((t) => t.id === selectedTrackId);
          setSelectedTrackId(matching ? matching.id : passageRes.audioTracks[0].id);
        }
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load Bible chapter.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [bookMeta.name, bookMeta.slug, chapterNumber, translation, user?.id]);

  const activeTrack = useMemo(() => {
    if (!passage || passage.audioTracks.length === 0) return null;
    return (
      passage.audioTracks.find((t) => t.id === selectedTrackId) ?? passage.audioTracks[0]
    );
  }, [passage, selectedTrackId]);

  useEffect(() => {
    const audioEl = audioRef.current;
    if (!audioEl) return;
    audioEl.playbackRate = SPEED_OPTIONS[audioRateIdx];
  }, [audioRateIdx, activeTrack?.url]);

  const speakFromIndex = (startIndex: number, rate: number) => {
    if (!passage || passage.verses.length === 0) return;
    if (startIndex >= passage.verses.length) {
      stopAllAudio();
      setActiveAudioVerseIdx(0);
      return;
    }

    setUsingSpeechFallback(true);
    setActiveAudioVerseIdx(startIndex);
    setIsPlayingAudio(true);

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const verse = passage.verses[startIndex];
      const utterance = new SpeechSynthesisUtterance(`Verse ${verse.verse}. ${verse.text}`);
      utterance.rate = rate;
      utterance.onend = () => {
        speakFromIndex(startIndex + 1, rate);
      };
      utterance.onerror = () => {
        stopAllAudio();
      };
      window.speechSynthesis.speak(utterance);
      return;
    }

    if (speechFallbackTimerRef.current !== null) {
      globalThis.clearInterval(speechFallbackTimerRef.current);
    }
    speechFallbackTimerRef.current = globalThis.setInterval(() => {
      setActiveAudioVerseIdx((prev) => {
        if (!passage || prev + 1 >= passage.verses.length) {
          stopAllAudio();
          return 0;
        }
        return prev + 1;
      });
    }, Math.round(3500 / rate));
  };

  const handleToggleAudio = async () => {
    setAudioNotice(null);
    if (isPlayingAudio) {
      if (usingSpeechFallback) {
        stopSpeechFallback();
        setIsPlayingAudio(false);
      } else if (audioRef.current) {
        audioRef.current.pause();
        setIsPlayingAudio(false);
      }
      return;
    }

    if (activeTrack && audioRef.current) {
      stopSpeechFallback();
      setIsAudioBuffering(true);
      try {
        audioRef.current.playbackRate = SPEED_OPTIONS[audioRateIdx];
        await audioRef.current.play();
        setIsPlayingAudio(true);
        setIsAudioBuffering(false);
        return;
      } catch {
        setIsAudioBuffering(false);
        setAudioNotice('Online audio stream could not play — using device speech fallback.');
      }
    }

    speakFromIndex(activeAudioVerseIdx, SPEED_OPTIONS[audioRateIdx]);
  };

  const handleTrackChange = async (nextId: string) => {
    const wasPlaying = isPlayingAudio && !usingSpeechFallback;
    setSelectedTrackId(nextId);
    setAudioNotice(null);
    setAudioCurrentTime(0);
    setAudioDuration(0);

    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlayingAudio(false);

    if (wasPlaying) {
      window.setTimeout(() => {
        if (audioRef.current) {
          audioRef.current.playbackRate = SPEED_OPTIONS[audioRateIdx];
          void audioRef.current
            .play()
            .then(() => setIsPlayingAudio(true))
            .catch(() => setIsPlayingAudio(false));
        }
      }, 60);
    }
  };

  const handleCycleAudioSpeed = () => {
    const nextIdx = (audioRateIdx + 1) % SPEED_OPTIONS.length;
    setAudioRateIdx(nextIdx);
    const nextRate = SPEED_OPTIONS[nextIdx];
    if (usingSpeechFallback && isPlayingAudio) {
      speakFromIndex(activeAudioVerseIdx, nextRate);
    } else if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
    }
  };

  const handleCycleFontSize = async () => {
    const order: Array<'sm' | 'md' | 'lg'> = ['sm', 'md', 'lg'];
    const prevFontSize = fontSize;
    const next = order[(order.indexOf(fontSize) + 1) % order.length];
    setErrorMsg(null);
    await executeWithRollback({
      snapshot: prevFontSize,
      optimisticValue: next,
      applyState: setFontSize,
      commit: async () => {
        await saveReaderFontSizePreference(user?.id, next);
        if (user) {
          await refreshProfile().catch(() => {});
        }
      },
      onError: (err) => {
        setErrorMsg(formatAuthError(err));
      },
    });
  };

  const handleToggleVerseBookmark = async (verseNum: number, text: string) => {
    setErrorMsg(null);
    try {
      const res = await toggleBibleBookmark(user?.id, {
        bookName: bookMeta.name,
        chapter: chapterNumber,
        verse: verseNum,
        translation,
        excerpt: text,
      });
      setBookmarks(res.bookmarks);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save verse bookmark.');
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setIsSavingNote(true);
    setErrorMsg(null);
    try {
      const parsedVerse = noteVerse ? Number.parseInt(noteVerse, 10) : selectedVerse;
      const updated = await createBibleNote(user?.id, {
        bookName: bookMeta.name,
        chapter: chapterNumber,
        verse: parsedVerse && !Number.isNaN(parsedVerse) ? parsedVerse : null,
        noteText,
      });
      setNotes(updated);
      setNoteText('');
      setNoteVerse('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save study note.');
    } finally {
      setIsSavingNote(false);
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

  const bookmarkedVerses = useMemo(() => {
    const set = new Set<number>();
    for (const bm of bookmarks) {
      if (
        bm.bookName.toLowerCase() === bookMeta.name.toLowerCase() &&
        bm.chapter === chapterNumber &&
        bm.verse !== null
      ) {
        set.add(bm.verse);
      }
    }
    return set;
  }, [bookMeta.name, bookmarks, chapterNumber]);

  const textSizeClass =
    fontSize === 'sm'
      ? 'text-body-md leading-relaxed'
      : fontSize === 'lg'
        ? 'text-title-md leading-relaxed'
        : 'text-body-lg leading-relaxed';

  const showPassageHeading =
    Boolean(passage?.heading) &&
    passage?.heading !== `${bookMeta.name} · Chapter ${chapterNumber}` &&
    passage?.heading !== `${bookMeta.subtitle} — Chapter ${chapterNumber}`;

  const audioProgressPercent = useMemo(() => {
    if (!usingSpeechFallback && audioDuration > 0) {
      return Math.min(100, Math.round((audioCurrentTime / audioDuration) * 100));
    }
    if (usingSpeechFallback && passage && passage.verses.length > 0) {
      return Math.round(((activeAudioVerseIdx + 1) / passage.verses.length) * 100);
    }
    return 0;
  }, [activeAudioVerseIdx, audioCurrentTime, audioDuration, passage, usingSpeechFallback]);

  return (
    <AppShell title={`${bookMeta.name} ${chapterNumber}`}>
      {/* Chapter arrows sit at the vertical centre of the screen edges */}
      <button
        type="button"
        disabled={chapterNumber <= 1}
        onClick={() => navigate(`/learning/reading/${bookMeta.slug}/${chapterNumber - 1}`)}
        aria-label="Previous chapter"
        className="fixed left-1 sm:left-2 lg:left-[84px] top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface/90 dark:bg-dark-surface-container/90 backdrop-blur text-light-on-surface dark:text-dark-on-surface shadow-lg flex items-center justify-center cursor-pointer transition-colors hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
      >
        <MaterialIcon name="chevron_left" size="lg" />
      </button>
      <button
        type="button"
        disabled={chapterNumber >= bookMeta.chapters}
        onClick={() => navigate(`/learning/reading/${bookMeta.slug}/${chapterNumber + 1}`)}
        aria-label="Next chapter"
        className="fixed right-1 sm:right-2 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface/90 dark:bg-dark-surface-container/90 backdrop-blur text-light-on-surface dark:text-dark-on-surface shadow-lg flex items-center justify-center cursor-pointer transition-colors hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
      >
        <MaterialIcon name="chevron_right" size="lg" />
      </button>

      <div className="flex flex-col gap-gutter-lg max-w-6xl">
        <BibleReaderToolbar
          bookMeta={bookMeta}
          chapterNumber={chapterNumber}
          translation={translation}
          fontSize={fontSize}
          notesCount={notes.length}
          audioTracks={passage?.audioTracks ?? []}
          activeTrackId={activeTrack?.id ?? null}
          speedLabel={`${SPEED_OPTIONS[audioRateIdx].toFixed(2).replace(/\.00$/, '.0')}x`}
          onSelectBookChapter={(slug, chapter) =>
            navigate(`/learning/reading/${slug}/${chapter}`)
          }
          onTranslationChange={setTranslation}
          onCycleFontSize={handleCycleFontSize}
          onTrackChange={(trackId) => void handleTrackChange(trackId)}
          onCycleSpeed={handleCycleAudioSpeed}
        />

        {/* Centred chapter heading */}
        <div className="flex flex-col items-center text-center gap-1 pt-gutter-sm">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            {bookMeta.name}
          </h1>
          <span className="font-mono text-title-lg text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            Chapter {chapterNumber}
          </span>
          <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
            {bookMeta.subtitle}
          </span>
        </div>

        {errorMsg && <ErrorBanner title="Reader notice" message={errorMsg} />}

        {/* Hidden native audio stream wired to online Bible MP3 */}
        <audio
          ref={audioRef}
          src={activeTrack?.url}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const el = e.currentTarget;
            if (Number.isFinite(el.duration)) {
              setAudioDuration(el.duration);
            }
          }}
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            setAudioCurrentTime(el.currentTime);
            if (passage && passage.verses.length > 0 && el.duration > 0) {
              const ratio = Math.min(0.999, Math.max(0, el.currentTime / el.duration));
              setActiveAudioVerseIdx(Math.floor(ratio * passage.verses.length));
            }
          }}
          onWaiting={() => setIsAudioBuffering(true)}
          onPlaying={() => {
            setIsAudioBuffering(false);
            setIsPlayingAudio(true);
          }}
          onPause={() => {
            if (!usingSpeechFallback) {
              setIsPlayingAudio(false);
            }
          }}
          onEnded={() => {
            setIsPlayingAudio(false);
            setAudioCurrentTime(0);
            setActiveAudioVerseIdx(0);
          }}
          onError={() => {
            setIsAudioBuffering(false);
            if (isPlayingAudio && !usingSpeechFallback) {
              setAudioNotice('Audio MP3 stream unavailable — switching to device voice.');
              speakFromIndex(activeAudioVerseIdx, SPEED_OPTIONS[audioRateIdx]);
            }
          }}
        />

        {isLoading || !passage ? (
          <LoadingSkeleton rows={6} />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-start">
            {/* Scripture Passage Column */}
            <article className="lg:col-span-2 flex flex-col gap-gutter-lg">
              {(showPassageHeading || selectedVerse !== null) && (
                <div className="flex flex-col items-center text-center gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
                  {showPassageHeading && (
                    <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                      {passage.heading}
                    </h2>
                  )}

                  {selectedVerse !== null && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        const v = passage.verses.find((item) => item.verse === selectedVerse);
                        if (v) {
                          void handleToggleVerseBookmark(v.verse, v.text);
                        }
                      }}
                    >
                      <MaterialIcon
                        name={bookmarkedVerses.has(selectedVerse) ? 'bookmark' : 'bookmark_border'}
                        size="sm"
                      />
                      <span>
                        {bookmarkedVerses.has(selectedVerse)
                          ? `Bookmarked v.${selectedVerse}`
                          : `Bookmark v.${selectedVerse}`}
                      </span>
                    </Button>
                  )}
                </div>
              )}

              <div className={`flex flex-col gap-gutter-sm max-w-prose font-body ${textSizeClass}`}>
                {passage.verses.map((v, idx) => {
                  const isHighlighted =
                    selectedVerse === v.verse || (isPlayingAudio && activeAudioVerseIdx === idx);
                  const isBookmarked = bookmarkedVerses.has(v.verse);
                  return (
                    <div key={v.verse} className="flex flex-col gap-gutter-xs">
                      {v.heading && v.heading !== passage.heading && (
                        <h3 className="font-title text-title-md text-light-primary dark:text-dark-primary pt-gutter-sm">
                          {v.heading}
                        </h3>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedVerse((prev) => (prev === v.verse ? null : v.verse));
                          setNoteVerse(String(v.verse));
                        }}
                        className={`text-left p-gutter-sm rounded-lg transition-colors cursor-pointer ${
                          isHighlighted
                            ? 'bg-light-primary-container/50 dark:bg-dark-secondary-container/50 ring-1 ring-light-primary/35 dark:ring-dark-primary/35'
                            : 'hover:bg-light-surface-container dark:hover:bg-dark-surface-container-low'
                        }`}
                      >
                        <p className="text-pretty text-light-on-surface dark:text-dark-on-surface">
                          <sup className="font-mono text-mono-sm text-light-primary dark:text-dark-primary mr-1.5 tabular-nums">
                            {v.verse}
                          </sup>
                          {v.text}
                          {isBookmarked && (
                            <MaterialIcon
                              name="bookmark"
                              size="sm"
                              className="inline-block ml-1.5 text-light-primary dark:text-dark-primary align-middle"
                            />
                          )}
                        </p>
                      </button>
                    </div>
                  );
                })}
              </div>
            </article>

            {/* Personal Study Notes & Bookmarks Rail */}
            <aside className="flex flex-col gap-gutter-md">
              <Card surface="low" className="flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Chapter Notes
                  </h2>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {notes.length} saved
                  </span>
                </div>

                {notes.length === 0 ? (
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Click any verse to highlight it, or add a personal reflection for {bookMeta.name}{' '}
                    {chapterNumber}.
                  </p>
                ) : (
                  <div className="flex flex-col gap-gutter-sm">
                    {notes.map((note) => (
                      <div
                        key={note.id}
                        className="p-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1"
                      >
                        <div className="flex items-center justify-between gap-gutter-xs">
                          <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                            {note.bookName} {note.chapter}
                            {note.verse ? `:${note.verse}` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteNote(note.id)}
                            aria-label="Delete note"
                            className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error cursor-pointer"
                          >
                            <MaterialIcon name="delete_outline" size="sm" />
                          </button>
                        </div>
                        <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                          {note.noteText}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={handleAddNote}
                  className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant"
                >
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                    <label
                      htmlFor="reader-note-input"
                      className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      Add personal note
                    </label>
                    <select
                      aria-label="Optional verse reference"
                      value={noteVerse}
                      onChange={(e) => setNoteVerse(e.target.value)}
                      className="min-w-0 max-w-full min-h-[38px] px-2 py-1 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-base md:text-mono-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
                    >
                      <option value="">Whole chapter</option>
                      {passage.verses.map((v) => (
                        <option key={v.verse} value={v.verse}>
                          Verse {v.verse}
                        </option>
                      ))}
                    </select>
                  </div>

                  <textarea
                    id="reader-note-input"
                    rows={3}
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder={`Write a reflection on ${bookMeta.name} ${chapterNumber}...`}
                    className="w-full p-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-base md:text-body-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
                  />

                  <Button
                    type="submit"
                    variant="primary"
                    disabled={isSavingNote || !noteText.trim()}
                  >
                    {isSavingNote ? 'Saving...' : 'Save note'}
                  </Button>
                </form>
              </Card>
            </aside>
          </div>
        )}
      </div>

      {passage && (
        <BibleAudioFab
          isPlaying={isPlayingAudio}
          isBuffering={isAudioBuffering}
          progressPercent={audioProgressPercent}
          notice={audioNotice}
          onToggle={() => void handleToggleAudio()}
        />
      )}
    </AppShell>
  );
}
