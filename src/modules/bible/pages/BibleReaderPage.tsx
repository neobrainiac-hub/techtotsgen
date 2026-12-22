import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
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
import { executeWithRollback } from '../../../lib/optimistic';
import { formatAuthError } from '../../../services/authService';
import {
  ALL_BIBLE_BOOKS,
  BIBLE_TRANSLATIONS,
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

function formatClockTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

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

  const handleSeek = (nextSeconds: number) => {
    if (!audioRef.current || !Number.isFinite(nextSeconds)) return;
    audioRef.current.currentTime = nextSeconds;
    setAudioCurrentTime(nextSeconds);
    if (passage && passage.verses.length > 0 && audioDuration > 0) {
      const ratio = Math.min(0.999, Math.max(0, nextSeconds / audioDuration));
      setActiveAudioVerseIdx(Math.floor(ratio * passage.verses.length));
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
    <AppShell
      title={`${bookMeta.name} ${chapterNumber}`}
      primaryAction={
        <div className="flex items-center gap-1 sm:gap-gutter-xs">
          <button
            type="button"
            onClick={handleCycleFontSize}
            aria-label={`Cycle text size (currently ${fontSize.toUpperCase()})`}
            className="min-h-[36px] px-2 sm:px-gutter-sm py-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container font-label text-label-sm sm:text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high cursor-pointer whitespace-nowrap"
          >
            Aa<span className="hidden sm:inline"> ({fontSize.toUpperCase()})</span>
          </button>
          <Link to="/learning/reading/plans">
            <Button variant="secondary" size="sm">
              <MaterialIcon name="edit_note" size="sm" className="sm:hidden" />
              <span className="hidden sm:inline">Notes ({notes.length})</span>
              <span className="sm:hidden">{notes.length}</span>
            </Button>
          </Link>
        </div>
      }
    >
      <div className="flex flex-col gap-gutter-lg max-w-6xl">
        {/* Top Reader Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
          <div className="flex flex-wrap items-center gap-gutter-xs sm:gap-gutter-sm min-w-0 flex-1">
            <Link
              to="/learning/reading"
              className="inline-flex items-center gap-1 min-h-[38px] font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface whitespace-nowrap"
            >
              <MaterialIcon name="arrow_back" size="sm" />
              <span>66 Books</span>
            </Link>

            <select
              aria-label="Select Bible book"
              value={bookMeta.slug}
              onChange={(e) => navigate(`/learning/reading/${e.target.value}/1`)}
              className="min-w-0 max-w-full flex-1 sm:flex-none min-h-[40px] px-2.5 py-1.5 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-xs font-label text-base md:text-label-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
            >
              {ALL_BIBLE_BOOKS.map((b) => (
                <option key={b.slug} value={b.slug}>
                  {b.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Select chapter"
              value={chapterNumber}
              onChange={(e) =>
                navigate(`/learning/reading/${bookMeta.slug}/${Number(e.target.value)}`)
              }
              className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-xs font-mono text-base md:text-mono-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
            >
              {Array.from({ length: bookMeta.chapters }, (_, i) => i + 1).map((ch) => (
                <option key={ch} value={ch}>
                  Ch. {ch}
                </option>
              ))}
            </select>

            <select
              aria-label="Translation"
              value={translation}
              onChange={(e) => setTranslation(e.target.value as BibleTranslation)}
              className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-xs font-mono text-base md:text-mono-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
            >
              {BIBLE_TRANSLATIONS.map((t) => (
                <option key={t.code} value={t.code}>
                  {t.shortDesc}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-gutter-xs">
            <Button
              variant="secondary"
              size="sm"
              disabled={chapterNumber <= 1}
              onClick={() => navigate(`/learning/reading/${bookMeta.slug}/${chapterNumber - 1}`)}
              aria-label="Previous chapter"
            >
              <MaterialIcon name="chevron_left" size="md" />
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={chapterNumber >= bookMeta.chapters}
              onClick={() => navigate(`/learning/reading/${bookMeta.slug}/${chapterNumber + 1}`)}
              aria-label="Next chapter"
            >
              <MaterialIcon name="chevron_right" size="md" />
            </Button>
          </div>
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
              <div className="flex flex-wrap items-start justify-between gap-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-gutter-xs">
                    <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                      {bookMeta.name} · Chapter {chapterNumber} ({passage.translation})
                    </span>
                    <Badge variant="neutral">{passage.sourceLabel}</Badge>
                  </div>
                  <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                    {passage.heading}
                  </h2>
                </div>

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

              {/* Sticky-style Inline Audio Bible Player Bar */}
              <Card
                surface="low"
                aria-label="Audio Bible player"
                className="flex flex-col gap-gutter-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm min-w-0">
                    <button
                      type="button"
                      onClick={() => void handleToggleAudio()}
                      aria-label={isPlayingAudio ? 'Pause audio Bible' : 'Play audio Bible'}
                      className="w-10 h-10 rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <MaterialIcon
                        name={
                          isAudioBuffering
                            ? 'hourglass_top'
                            : isPlayingAudio
                              ? 'pause'
                              : 'play_arrow'
                        }
                        size="lg"
                      />
                    </button>
                    <div className="min-w-0">
                      <span className="font-label text-label-lg block text-light-on-surface dark:text-dark-on-surface truncate">
                        Audio Bible · {passage.bookName} {passage.chapter} (
                        {passage.audioSourceLabel ?? passage.translation})
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {usingSpeechFallback
                          ? `Device narration · Verse ${passage.verses[activeAudioVerseIdx]?.verse ?? 1} of ${passage.verses.length}`
                          : activeTrack
                            ? `${formatClockTime(audioCurrentTime)} / ${
                                audioDuration > 0
                                  ? formatClockTime(audioDuration)
                                  : passage.audioDurationLabel
                              }${isPlayingAudio ? ` · ${activeTrack.label}` : ''}`
                            : `Audio stream unavailable offline`}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-gutter-xs w-full sm:w-auto">
                    {passage.audioTracks.length > 0 && (
                      <select
                        aria-label="Select audio narrator"
                        value={activeTrack?.id ?? ''}
                        onChange={(e) => void handleTrackChange(e.target.value)}
                        className="min-w-0 flex-1 sm:flex-none max-w-full min-h-[40px] px-2 py-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container font-label text-base md:text-label-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
                      >
                        {passage.audioTracks.map((track) => (
                          <option key={track.id} value={track.id}>
                            {track.label}
                          </option>
                        ))}
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={handleCycleAudioSpeed}
                      aria-label="Cycle audio playback speed"
                      className="min-h-[40px] px-2.5 py-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface cursor-pointer hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high tabular-nums shrink-0"
                    >
                      {SPEED_OPTIONS[audioRateIdx].toFixed(2).replace(/\.00$/, '.0')}x
                    </button>
                  </div>
                </div>

                {activeTrack && !usingSpeechFallback ? (
                  <input
                    type="range"
                    min={0}
                    max={audioDuration > 0 ? audioDuration : 100}
                    step={0.5}
                    value={audioDuration > 0 ? audioCurrentTime : 0}
                    disabled={audioDuration <= 0}
                    onChange={(e) => handleSeek(Number(e.target.value))}
                    aria-label="Seek Audio Bible timeline"
                    className="w-full accent-light-primary dark:accent-dark-primary cursor-pointer"
                  />
                ) : (
                  <div className="w-full h-1.5 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest overflow-hidden">
                    <div
                      className="h-full rounded-full bg-light-primary dark:bg-dark-primary-container transition-all duration-300"
                      style={{ width: `${isPlayingAudio ? audioProgressPercent : 0}%` }}
                    />
                  </div>
                )}

                {audioNotice && (
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {audioNotice}
                  </p>
                )}
              </Card>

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
    </AppShell>
  );
}
