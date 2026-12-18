import { z } from 'zod';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  BibleAudioTrack,
  BibleBookMeta,
  BibleBookmark,
  BibleChapterPassage,
  BibleHistoryEntry,
  BibleNote,
  BiblePlanDayReading,
  BibleReadingPlan,
  BibleTranslation,
  BibleVerse,
} from '../types/domain';

export const bibleNoteSchema = z.object({
  bookName: z.string().trim().min(1).max(60),
  chapter: z.number().int().min(1).max(150),
  verse: z.number().int().min(1).max(176).nullable().optional(),
  noteText: z
    .string()
    .trim()
    .min(2, 'Please write at least 2 characters for your reflection.')
    .max(1500, 'Notes must be 1,500 characters or fewer.'),
});

function toSlug(name: string): string {
  return name.toLowerCase().replace(/\s+/g, '-');
}

const RAW_OLD_TESTAMENT: Array<[string, string, number, string]> = [
  ['Genesis', 'GEN', 50, 'Beginnings & Promise'],
  ['Exodus', 'EXO', 40, 'Deliverance & Covenant'],
  ['Leviticus', 'LEV', 27, 'Holiness & Worship'],
  ['Numbers', 'NUM', 36, 'Wilderness Journey'],
  ['Deuteronomy', 'DEU', 34, 'Renewal of Covenant'],
  ['Joshua', 'JOS', 24, 'Entering the Land'],
  ['Judges', 'JDG', 21, 'Cycles & Deliverers'],
  ['Ruth', 'RUT', 4, 'Loyalty & Redemption'],
  ['1 Samuel', '1SA', 31, 'Prophet & First Kings'],
  ['2 Samuel', '2SA', 24, 'Reign of David'],
  ['1 Kings', '1KI', 22, 'Temple & Divided Kingdom'],
  ['2 Kings', '2KI', 25, 'Prophets & Exile'],
  ['1 Chronicles', '1CH', 29, 'Royal Lineage & Worship'],
  ['2 Chronicles', '2CH', 36, 'Temple & Restoration'],
  ['Ezra', 'EZR', 10, 'Rebuilding the Temple'],
  ['Nehemiah', 'NEH', 13, 'Rebuilding the Walls'],
  ['Esther', 'EST', 10, 'Courage & Providence'],
  ['Job', 'JOB', 42, 'Faith in Trial'],
  ['Psalms', 'PSA', 150, 'Songs, Prayers & Praise'],
  ['Proverbs', 'PRO', 31, 'Wisdom for Daily Living'],
  ['Ecclesiastes', 'ECC', 12, 'Meaning Under Heaven'],
  ['Song of Solomon', 'SNG', 8, 'Song of Faithful Love'],
  ['Isaiah', 'ISA', 66, 'Prophecy of Hope'],
  ['Jeremiah', 'JER', 52, 'New Covenant Foretold'],
  ['Lamentations', 'LAM', 5, 'Sorrow & Steadfast Mercy'],
  ['Ezekiel', 'EZK', 48, 'Vision of Renewal'],
  ['Daniel', 'DAN', 12, 'Faithfulness in Exile'],
  ['Hosea', 'HOS', 14, 'Steadfast Love'],
  ['Joel', 'JOL', 3, 'Spirit & Restoration'],
  ['Amos', 'AMO', 9, 'Justice & Righteousness'],
  ['Obadiah', 'OBA', 1, 'Day of Justice'],
  ['Jonah', 'JON', 4, 'Mercy Beyond Borders'],
  ['Micah', 'MIC', 7, 'Act Justly, Love Mercy'],
  ['Nahum', 'NAM', 3, 'Strength in Trouble'],
  ['Habakkuk', 'HAB', 3, 'Living by Faith'],
  ['Zephaniah', 'ZEP', 3, 'Rejoicing Restored'],
  ['Haggai', 'HAG', 2, 'Prioritizing God’s House'],
  ['Zechariah', 'ZEC', 14, 'Visions of the King'],
  ['Malachi', 'MAL', 4, 'Faithful Stewardship'],
];

const RAW_NEW_TESTAMENT: Array<[string, string, number, string]> = [
  ['Matthew', 'MAT', 28, 'Gospel of the Kingdom'],
  ['Mark', 'MRK', 16, 'Servant King in Action'],
  ['Luke', 'LUK', 24, 'Compassion & Good News'],
  ['John', 'JHN', 21, 'Word Made Flesh'],
  ['Acts', 'ACT', 28, 'Witness to the World'],
  ['Romans', 'ROM', 16, 'Grace & New Life'],
  ['1 Corinthians', '1CO', 16, 'Unity & Love in Action'],
  ['2 Corinthians', '2CO', 13, 'Strength in Weakness'],
  ['Galatians', 'GAL', 6, 'Freedom & Fruit of the Spirit'],
  ['Ephesians', 'EPH', 6, 'Purpose & Spiritual Armor'],
  ['Philippians', 'PHP', 4, 'Joy in Every Season'],
  ['Colossians', 'COL', 4, 'Rooted & Built Up'],
  ['1 Thessalonians', '1TH', 5, 'Encouragement & Hope'],
  ['2 Thessalonians', '2TH', 3, 'Steadfast Work & Peace'],
  ['1 Timothy', '1TI', 6, 'Example for Young Believers'],
  ['2 Timothy', '2TI', 4, 'Endurance & Scripture'],
  ['Titus', 'TIT', 3, 'Good Works & Kindness'],
  ['Philemon', 'PHM', 1, 'Reconciliation in Grace'],
  ['Hebrews', 'HEB', 13, 'Faithful Endurance'],
  ['James', 'JAS', 5, 'Wisdom & Faith in Action'],
  ['1 Peter', '1PE', 5, 'Living Hope'],
  ['2 Peter', '2PE', 3, 'Growing in Knowledge'],
  ['1 John', '1JN', 5, 'Walking in Light & Love'],
  ['2 John', '2JN', 1, 'Truth & Love'],
  ['3 John', '3JN', 1, 'Hospitality & Integrity'],
  ['Jude', 'JUD', 1, 'Keep Yourselves in Love'],
  ['Revelation', 'REV', 22, 'All Things Made New'],
];

export const OLD_TESTAMENT_BOOKS: BibleBookMeta[] = RAW_OLD_TESTAMENT.map(
  ([name, usfm, chapters, subtitle]) => ({
    name,
    slug: toSlug(name),
    usfm,
    chapters,
    testament: 'old',
    subtitle,
  }),
);

export const NEW_TESTAMENT_BOOKS: BibleBookMeta[] = RAW_NEW_TESTAMENT.map(
  ([name, usfm, chapters, subtitle]) => ({
    name,
    slug: toSlug(name),
    usfm,
    chapters,
    testament: 'new',
    subtitle,
  }),
);

export const ALL_BIBLE_BOOKS: BibleBookMeta[] = [
  ...OLD_TESTAMENT_BOOKS,
  ...NEW_TESTAMENT_BOOKS,
];

export function findBibleBook(bookSlugOrName: string): BibleBookMeta {
  const normalized = decodeURIComponent(bookSlugOrName).trim().toLowerCase();
  return (
    ALL_BIBLE_BOOKS.find(
      (b) =>
        b.slug === normalized ||
        b.name.toLowerCase() === normalized ||
        b.usfm.toLowerCase() === normalized,
    ) ?? NEW_TESTAMENT_BOOKS[3] // John fallback
  );
}

export const BIBLE_TRANSLATIONS: Array<{
  code: BibleTranslation;
  helloAoId: string;
  label: string;
  shortDesc: string;
}> = [
  {
    code: 'BSB',
    helloAoId: 'BSB',
    label: 'Berean Standard Bible (Text + Audio)',
    shortDesc: 'BSB · Text & Audio',
  },
  {
    code: 'WEB',
    helloAoId: 'ENGWEBP',
    label: 'World English Bible',
    shortDesc: 'WEB · Modern English',
  },
  {
    code: 'KJV',
    helloAoId: 'eng_kjv',
    label: 'King James Version (Text + Audio)',
    shortDesc: 'KJV · Classic + Audio',
  },
  {
    code: 'ASV',
    helloAoId: 'eng_asv',
    label: 'American Standard Version (1901)',
    shortDesc: 'ASV · Study Text',
  },
];

export const DAILY_VERSE = {
  bookName: 'Proverbs',
  bookSlug: 'proverbs',
  chapter: 3,
  verseStart: 5,
  verseEnd: 6,
  reference: 'Proverbs 3:5–6',
  translation: 'BSB' as BibleTranslation,
  text: 'Trust in the LORD with all your heart, and lean not on your own understanding; in all your ways acknowledge Him, and He will make your paths straight.',
  audioUrl: 'https://audio.bible.helloao.org/api/BSB/PRO/3/audio/hays.mp3',
  audioLabel: 'Berean Audio · Bob Hays',
};

const DAILY_VERSE_SEEDS = [
  { bookSlug: 'proverbs', chapter: 3, verseStart: 5, verseEnd: 6 },
  { bookSlug: 'psalms', chapter: 23, verseStart: 1, verseEnd: 3 },
  { bookSlug: 'john', chapter: 15, verseStart: 5, verseEnd: 5 },
  { bookSlug: 'philippians', chapter: 4, verseStart: 6, verseEnd: 7 },
  { bookSlug: 'joshua', chapter: 1, verseStart: 9, verseEnd: 9 },
  { bookSlug: 'isaiah', chapter: 40, verseStart: 31, verseEnd: 31 },
  { bookSlug: 'james', chapter: 1, verseStart: 5, verseEnd: 5 },
];

export interface DailyVerseHighlight {
  bookName: string;
  bookSlug: string;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  reference: string;
  translation: BibleTranslation;
  text: string;
  audioUrl: string | null;
  audioLabel: string | null;
}

const CURATED_PASSAGES: Record<
  string,
  { heading: string; verses: BibleVerse[]; audioDurationLabel: string }
> = {
  'proverbs:3': {
    heading: 'Trust and Wisdom for Every Path',
    audioDurationLabel: '03:12',
    verses: [
      { verse: 1, text: 'My son, do not forget my teaching, but let your heart keep my commandments;' },
      { verse: 2, text: 'for they will add length to your days, years and peace to your life.' },
      { verse: 3, text: 'Never let loving devotion or faithfulness leave you; bind them around your neck, write them on the tablet of your heart.' },
      { verse: 4, text: 'Then you will find favor and high regard in the sight of God and man.' },
      { verse: 5, text: 'Trust in the LORD with all your heart, and lean not on your own understanding;' },
      { verse: 6, text: 'in all your ways acknowledge Him, and He will make your paths straight.' },
      { verse: 7, text: 'Be not wise in your own eyes; fear the LORD and turn away from evil.' },
      { verse: 13, text: 'Blessed is the man who finds wisdom, the man who acquires understanding,' },
      { verse: 14, text: 'for she is more profitable than silver, and her gain is better than fine gold.' },
      { verse: 17, text: 'Her ways are ways of pleasantness, and all her paths are peace.' },
    ],
  },
  'john:15': {
    heading: 'The True Vine',
    audioDurationLabel: '04:18',
    verses: [
      { verse: 1, text: '“I am the true vine, and My Father is the keeper of the vineyard.”' },
      { verse: 2, text: '“He cuts off every branch in Me that bears no fruit, and every branch that does bear fruit, He prunes to make it even more fruitful.”' },
      { verse: 3, text: '“You are already clean because of the word I have spoken to you.”' },
      { verse: 4, text: '“Remain in Me, and I will remain in you. Just as no branch can bear fruit by itself unless it remains in the vine, neither can you bear fruit unless you remain in Me.”' },
      { verse: 5, text: '“I am the vine and you are the branches. The one who remains in Me, and I in him, will bear much fruit. For apart from Me you can do nothing.”' },
      { verse: 7, text: '“If you remain in Me and My words remain in you, ask whatever you wish, and it will be done for you.”' },
      { verse: 8, text: '“This is to My Father’s glory, that you bear much fruit, proving yourselves to be My disciples.”' },
      { verse: 9, text: '“As the Father has loved Me, so have I loved you. Remain in My love.”' },
      { verse: 11, text: '“I have told you these things so that My joy may be in you and your joy may be complete.”' },
      { verse: 12, text: '“This is My commandment, that you love one another as I have loved you.”' },
      { verse: 13, text: '“Greater love has no one than this, that he lay down his life for his friends.”' },
      { verse: 16, text: '“You did not choose Me, but I chose you. And I appointed you to go and bear fruit—fruit that will remain.”' },
    ],
  },
  'john:14': {
    heading: 'The Way, the Truth, and the Life',
    audioDurationLabel: '04:05',
    verses: [
      { verse: 1, text: '“Do not let your hearts be troubled. You believe in God; believe in Me as well.”' },
      { verse: 6, text: 'Jesus answered, “I am the way and the truth and the life. No one comes to the Father except through Me.”' },
      { verse: 15, text: '“If you love Me, you will keep My commandments.”' },
      { verse: 26, text: '“But the Advocate, the Holy Spirit, whom the Father will send in My name, will teach you all things and will remind you of everything I have told you.”' },
      { verse: 27, text: '“Peace I leave with you; My peace I give to you. I do not give to you as the world gives. Do not let your hearts be troubled; do not be afraid.”' },
    ],
  },
  'psalms:23': {
    heading: 'The LORD Is My Shepherd',
    audioDurationLabel: '01:54',
    verses: [
      { verse: 1, text: 'The LORD is my shepherd; I shall not want.' },
      { verse: 2, text: 'He makes me lie down in green pastures; He leads me beside quiet waters.' },
      { verse: 3, text: 'He restores my soul; He guides me in the paths of righteousness for the sake of His name.' },
      { verse: 4, text: 'Even though I walk through the valley of the shadow of death, I will fear no evil, for You are with me; Your rod and Your staff, they comfort me.' },
      { verse: 5, text: 'You prepare a table before me in the presence of my enemies. You anoint my head with oil; my cup overflows.' },
      { verse: 6, text: 'Surely goodness and mercy will follow me all the days of my life, and I will dwell in the house of the LORD forever.' },
    ],
  },
  'genesis:1': {
    heading: 'In the Beginning',
    audioDurationLabel: '04:40',
    verses: [
      { verse: 1, text: 'In the beginning God created the heavens and the earth.' },
      { verse: 2, text: 'Now the earth was formless and void, and darkness was over the surface of the deep. And the Spirit of God was hovering over the surface of the waters.' },
      { verse: 3, text: 'And God said, “Let there be light,” and there was light.' },
      { verse: 4, text: 'And God saw that the light was good, and He separated the light from the darkness.' },
      { verse: 27, text: 'So God created man in His own image; in the image of God He created him; male and female He created them.' },
      { verse: 31, text: 'And God looked upon all that He had made, and indeed, it was very good. And there was evening, and there was morning—the sixth day.' },
    ],
  },
  'matthew:5': {
    heading: 'The Beatitudes & Salt and Light',
    audioDurationLabel: '05:10',
    verses: [
      { verse: 3, text: '“Blessed are the poor in spirit, for theirs is the kingdom of heaven.”' },
      { verse: 6, text: '“Blessed are those who hunger and thirst for righteousness, for they will be filled.”' },
      { verse: 9, text: '“Blessed are the peacemakers, for they will be called sons of God.”' },
      { verse: 13, text: '“You are the salt of the earth. But if the salt loses its savor, how can it be made salty again?”' },
      { verse: 14, text: '“You are the light of the world. A city on a hill cannot be hidden.”' },
      { verse: 16, text: '“In the same way, let your light shine before men, that they may see your good deeds and glorify your Father in heaven.”' },
    ],
  },
  '1-corinthians:13': {
    heading: 'The Way of Love',
    audioDurationLabel: '02:38',
    verses: [
      { verse: 1, text: 'If I speak in the tongues of men and of angels, but have not love, I am only a ringing gong or a clanging cymbal.' },
      { verse: 4, text: 'Love is patient, love is kind. It does not envy, it does not boast, it is not proud.' },
      { verse: 5, text: 'It is not rude, it is not self-seeking, it is not easily angered, it keeps no account of wrongs.' },
      { verse: 6, text: 'Love takes no pleasure in evil, but rejoices in the truth.' },
      { verse: 7, text: 'It bears all things, believes all things, hopes all things, endures all things.' },
      { verse: 8, text: 'Love never fails. But where there are prophecies, they will cease; where there are tongues, they will be restrained; where there is knowledge, it will be dismissed.' },
      { verse: 13, text: 'And now these three remain: faith, hope, and love; but the greatest of these is love.' },
    ],
  },
  'philippians:4': {
    heading: 'Peace, Gratitude & What Is True',
    audioDurationLabel: '03:20',
    verses: [
      { verse: 4, text: 'Rejoice in the Lord always. I will say it again: Rejoice!' },
      { verse: 6, text: 'Be anxious for nothing, but in everything, by prayer and petition, with thanksgiving, present your requests to God.' },
      { verse: 7, text: 'And the peace of God, which surpasses all understanding, will guard your hearts and your minds in Christ Jesus.' },
      { verse: 8, text: 'Finally, brothers, whatever is true, whatever is honorable, whatever is right, whatever is pure, whatever is lovely, whatever is admirable—if anything is excellent or praiseworthy—think on these things.' },
      { verse: 13, text: 'I can do all things through Christ who strengthens me.' },
    ],
  },
  'james:1': {
    heading: 'Wisdom and Doing the Word',
    audioDurationLabel: '03:45',
    verses: [
      { verse: 5, text: 'Now if any of you lacks wisdom, he should ask God, who gives generously to all without finding fault, and it will be given to him.' },
      { verse: 17, text: 'Every good and perfect gift is from above, coming down from the Father of the heavenly lights, with whom there is no change or shifting shadow.' },
      { verse: 19, text: 'My beloved brothers, understand this: Everyone should be quick to listen, slow to speak, and slow to anger,' },
      { verse: 22, text: 'Be doers of the word, and not hearers only. Otherwise, you are deceiving yourselves.' },
    ],
  },
};

const READER_LABELS: Record<string, string> = {
  hays: 'Bob Hays (Studio)',
  david: 'David (Clear Voice)',
  souer: 'Stephen Souer (Narrator)',
  wordproject: 'Classic Audio (WordProject)',
};

const READER_PRIORITY = ['hays', 'david', 'souer', 'wordproject'];

interface HelloAoContentPart {
  text?: string;
  noteId?: number;
  lineBreak?: boolean;
}

interface HelloAoChapterBlock {
  type?: string;
  number?: number;
  content?: Array<string | HelloAoContentPart>;
}

interface HelloAoChapterResponse {
  translation?: {
    id?: string;
    name?: string;
    shortName?: string;
  };
  chapter?: {
    number?: number;
    content?: HelloAoChapterBlock[];
  };
  thisChapterAudioLinks?: Record<string, string>;
}

const chapterCache = new Map<string, BibleChapterPassage>();

function extractHelloAoText(parts: Array<string | HelloAoContentPart> | undefined): string {
  if (!Array.isArray(parts)) return '';
  const tokens: string[] = [];
  for (const part of parts) {
    if (typeof part === 'string') {
      if (part.trim()) tokens.push(part);
      continue;
    }
    if (part && typeof part === 'object') {
      if (typeof part.noteId === 'number' && !part.text) {
        continue;
      }
      if (typeof part.text === 'string' && part.text.trim()) {
        tokens.push(part.text);
      }
    }
  }
  return tokens
    .join(' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([“‘])\s+/g, '$1')
    .replace(/\s+([”’])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseHelloAoAudioTracks(
  links: Record<string, string> | undefined,
): BibleAudioTrack[] {
  if (!links || typeof links !== 'object') return [];
  return Object.entries(links)
    .filter(([, url]) => typeof url === 'string' && /^https?:\/\//i.test(url))
    .sort(([a], [b]) => {
      const idxA = READER_PRIORITY.indexOf(a);
      const idxB = READER_PRIORITY.indexOf(b);
      if (idxA === -1 && idxB === -1) return a.localeCompare(b);
      if (idxA === -1) return 1;
      if (idxB === -1) return -1;
      return idxA - idxB;
    })
    .map(([key, url]) => ({
      id: key,
      label:
        READER_LABELS[key] ??
        `${key.charAt(0).toUpperCase()}${key.slice(1)} Audio`,
      url,
    }));
}

async function fetchHelloAoJson(
  helloAoId: string,
  usfm: string,
  chapter: number,
  timeoutMs = 5500,
): Promise<HelloAoChapterResponse | null> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(
      `https://bible.helloao.org/api/${encodeURIComponent(helloAoId)}/${encodeURIComponent(usfm)}/${chapter}.json`,
      { signal: controller.signal },
    );
    window.clearTimeout(timer);
    if (!res.ok) return null;
    return (await res.json()) as HelloAoChapterResponse;
  } catch {
    return null;
  }
}

export async function fetchBibleChapterPassage(
  bookSlugOrName: string,
  chapterInput: number,
  translation: BibleTranslation = 'BSB',
): Promise<BibleChapterPassage> {
  const book = findBibleBook(bookSlugOrName);
  const chapter = Math.max(1, Math.min(book.chapters, Math.floor(chapterInput) || 1));
  const cacheKey = `${translation}:${book.usfm}:${chapter}`;
  const cached = chapterCache.get(cacheKey);
  if (cached) return cached;

  const key = `${book.slug}:${chapter}`;
  const curated = CURATED_PASSAGES[key];
  const translationMeta =
    BIBLE_TRANSLATIONS.find((t) => t.code === translation) ?? BIBLE_TRANSLATIONS[0];

  // Primary source: Free Use Bible API (bible.helloao.org) — full 66 books + chapter MP3 audio
  const primaryJson = await fetchHelloAoJson(translationMeta.helloAoId, book.usfm, chapter);
  if (primaryJson?.chapter?.content && Array.isArray(primaryJson.chapter.content)) {
    const verses: BibleVerse[] = [];
    let pendingHeading: string | undefined;
    let firstHeading: string | undefined;

    for (const block of primaryJson.chapter.content) {
      if (block.type === 'heading') {
        const headingText = extractHelloAoText(block.content);
        if (headingText) {
          pendingHeading = headingText;
          if (!firstHeading) firstHeading = headingText;
        }
      } else if (block.type === 'verse' && typeof block.number === 'number') {
        const text = extractHelloAoText(block.content);
        if (text) {
          verses.push({
            verse: block.number,
            text,
            heading: pendingHeading,
          });
          pendingHeading = undefined;
        }
      }
    }

    if (verses.length > 0) {
      let audioTracks = parseHelloAoAudioTracks(primaryJson.thisChapterAudioLinks);
      let audioSourceLabel: string | null =
        audioTracks.length > 0 ? `${translationMeta.code} Audio` : null;

      // If this translation has no native chapter MP3 (e.g. WEB / ASV), attach BSB audio track
      if (audioTracks.length === 0 && translation !== 'BSB') {
        const audioJson = await fetchHelloAoJson('BSB', book.usfm, chapter, 3500);
        audioTracks = parseHelloAoAudioTracks(audioJson?.thisChapterAudioLinks);
        if (audioTracks.length > 0) {
          audioSourceLabel = 'BSB Audio Narration';
        }
      }

      const totalMinutes = Math.max(1, Math.round(verses.length / 7));
      const passage: BibleChapterPassage = {
        bookName: book.name,
        bookSlug: book.slug,
        usfm: book.usfm,
        chapter,
        translation,
        translationName: primaryJson.translation?.name ?? translationMeta.label,
        heading: firstHeading ?? curated?.heading ?? `${book.name} · Chapter ${chapter}`,
        verses,
        isFullScripture: true,
        audioDurationLabel: `${String(totalMinutes).padStart(2, '0')}:${String(
          (verses.length * 11) % 60,
        ).padStart(2, '0')}`,
        audioTracks,
        audioSourceLabel,
        sourceLabel: 'Online Bible API (Free Use Bible)',
      };
      chapterCache.set(cacheKey, passage);
      return passage;
    }
  }

  // Secondary text source: bible-api.com (WEB / KJV)
  const apiTranslation = translation === 'KJV' ? 'kjv' : 'web';
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://bible-api.com/${encodeURIComponent(`${book.name} ${chapter}`)}?translation=${apiTranslation}`,
      { signal: controller.signal },
    );
    window.clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as {
        verses?: Array<{ verse: number; text: string }>;
      };
      if (Array.isArray(json.verses) && json.verses.length > 0) {
        const verses = json.verses.map((v) => ({
          verse: Number(v.verse),
          text: String(v.text).replace(/\s+/g, ' ').trim(),
        }));
        const minutes = Math.max(2, Math.round(verses.length / 7));
        const passage: BibleChapterPassage = {
          bookName: book.name,
          bookSlug: book.slug,
          usfm: book.usfm,
          chapter,
          translation,
          translationName: translationMeta.label,
          heading: curated?.heading ?? `${book.name} · Chapter ${chapter}`,
          verses,
          isFullScripture: true,
          audioDurationLabel: `0${minutes}:${String((verses.length * 9) % 60).padStart(2, '0')}`,
          audioTracks: [
            {
              id: 'hays',
              label: 'Bob Hays (Studio)',
              url: `https://audio.bible.helloao.org/api/BSB/${book.usfm}/${chapter}/audio/hays.mp3`,
            },
          ],
          audioSourceLabel: 'BSB Audio Narration',
          sourceLabel: 'Online Bible API (bible-api.com)',
        };
        chapterCache.set(cacheKey, passage);
        return passage;
      }
    }
  } catch {
    // Graceful offline fallback handled below
  }

  if (curated) {
    return {
      bookName: book.name,
      bookSlug: book.slug,
      usfm: book.usfm,
      chapter,
      translation,
      translationName: translationMeta.label,
      heading: curated.heading,
      verses: curated.verses,
      isFullScripture: true,
      audioDurationLabel: curated.audioDurationLabel,
      audioTracks: [],
      audioSourceLabel: null,
      sourceLabel: 'Offline Study Cache',
    };
  }

  return {
    bookName: book.name,
    bookSlug: book.slug,
    usfm: book.usfm,
    chapter,
    translation,
    translationName: translationMeta.label,
    heading: `${book.subtitle} — Chapter ${chapter}`,
    verses: [
      {
        verse: 1,
        text: `${book.name} ${chapter} could not be fetched while offline. Reconnect to load the full scripture text and MP3 audio narration from the online Bible API.`,
      },
    ],
    isFullScripture: false,
    audioDurationLabel: '00:00',
    audioTracks: [],
    audioSourceLabel: null,
    sourceLabel: 'Offline Fallback',
  };
}

export async function fetchDailyVerseData(): Promise<DailyVerseHighlight> {
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000,
  );
  const seed = DAILY_VERSE_SEEDS[Math.abs(dayOfYear) % DAILY_VERSE_SEEDS.length];
  try {
    const passage = await fetchBibleChapterPassage(seed.bookSlug, seed.chapter, 'BSB');
    const selected = passage.verses.filter(
      (v) => v.verse >= seed.verseStart && v.verse <= seed.verseEnd,
    );
    if (selected.length > 0) {
      const refSuffix =
        seed.verseStart === seed.verseEnd
          ? `${seed.verseStart}`
          : `${seed.verseStart}–${seed.verseEnd}`;
      return {
        bookName: passage.bookName,
        bookSlug: passage.bookSlug,
        chapter: passage.chapter,
        verseStart: seed.verseStart,
        verseEnd: seed.verseEnd,
        reference: `${passage.bookName} ${passage.chapter}:${refSuffix}`,
        translation: passage.translation,
        text: selected.map((v) => v.text).join(' '),
        audioUrl: passage.audioTracks[0]?.url ?? null,
        audioLabel: passage.audioTracks[0]?.label ?? null,
      };
    }
  } catch {
    // Fallback to DAILY_VERSE
  }
  return DAILY_VERSE;
}

export const PREVIEW_READING_PLANS: BibleReadingPlan[] = [
  {
    id: 'preview-plan-gospels',
    slug: 'gospels-in-30-days',
    title: 'Gospels in 30 Days',
    description:
      'Today’s reading: John 15–16 with reflection prompts for builders and families.',
    totalDays: 30,
    category: 'Gospels',
    minutesPerDay: 6,
    participantsCount: 1840,
    dailyReadings: [
      { day: 1, book: 'Matthew', chapter: 5, summary: 'The Beatitudes and living as salt and light.' },
      { day: 2, book: 'John', chapter: 14, summary: 'Peace, purpose, and guidance.' },
      { day: 19, book: 'John', chapter: 15, summary: 'The Vine and the Branches — staying rooted.' },
    ],
    progress: {
      currentDay: 19,
      completedDays: Array.from({ length: 18 }, (_, i) => i + 1),
      updatedAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
    },
  },
  {
    id: 'preview-plan-wisdom',
    slug: 'foundations-of-wisdom',
    title: 'Foundations of Wisdom',
    description:
      'Daily Proverbs & Psalms readings focused on discernment, patience, and craft.',
    totalDays: 21,
    category: 'Wisdom',
    minutesPerDay: 4,
    participantsCount: 1420,
    dailyReadings: [
      { day: 1, book: 'Proverbs', chapter: 3, summary: 'Trust and steady paths for daily work.' },
      { day: 2, book: 'Psalms', chapter: 23, summary: 'Confidence in the Good Shepherd.' },
      { day: 3, book: 'James', chapter: 1, summary: 'Asking for wisdom and practicing truth.' },
    ],
    progress: null,
  },
  {
    id: 'preview-plan-creators',
    slug: 'creators-and-stewards',
    title: 'Creators & Stewards',
    description:
      '14-day study exploring Genesis, 1 Corinthians 13, and Philippians on purposeful building.',
    totalDays: 14,
    category: 'Stewardship',
    minutesPerDay: 5,
    participantsCount: 915,
    dailyReadings: [
      { day: 1, book: 'Genesis', chapter: 1, summary: 'Order, light, and intentional making.' },
      { day: 2, book: '1 Corinthians', chapter: 13, summary: 'Building together with patience and love.' },
      { day: 3, book: 'Philippians', chapter: 4, summary: 'Gratitude and focus on what is noble.' },
    ],
    progress: null,
  },
];

const PREVIEW_BOOKMARKS: BibleBookmark[] = [
  {
    id: 'preview-bm-1',
    userId: 'preview-self',
    bookName: 'John',
    chapter: 15,
    verse: 5,
    translation: 'WEB',
    excerpt:
      '“I am the vine. You are the branches. He who remains in me and I in him bears much fruit, for apart from me you can do nothing.”',
    createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
  },
  {
    id: 'preview-bm-2',
    userId: 'preview-self',
    bookName: 'Proverbs',
    chapter: 3,
    verse: 5,
    translation: 'WEB',
    excerpt:
      '“Trust in the Lord with all your heart, and don’t lean on your own understanding.”',
    createdAt: new Date(Date.now() - 26 * 3600 * 1000).toISOString(),
  },
];

const PREVIEW_NOTES: BibleNote[] = [
  {
    id: 'preview-note-1',
    userId: 'preview-self',
    bookName: 'John',
    chapter: 15,
    verse: 5,
    noteText:
      'Reminder for our Robotics & Faith study group: true creativity flows from staying rooted.',
    createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
  },
  {
    id: 'preview-note-2',
    userId: 'preview-self',
    bookName: 'John',
    chapter: 15,
    verse: 12,
    noteText: 'Core theme of stewardship and servant leadership across student teams.',
    createdAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
  },
];

const PREVIEW_HISTORY: BibleHistoryEntry[] = [
  {
    id: 'preview-hist-1',
    userId: 'preview-self',
    bookName: 'John',
    chapter: 15,
    translation: 'WEB',
    readAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
  },
  {
    id: 'preview-hist-2',
    userId: 'preview-self',
    bookName: 'John',
    chapter: 14,
    translation: 'WEB',
    readAt: new Date(Date.now() - 26 * 3600 * 1000).toISOString(),
  },
  {
    id: 'preview-hist-3',
    userId: 'preview-self',
    bookName: 'Proverbs',
    chapter: 3,
    translation: 'WEB',
    readAt: new Date(Date.now() - 52 * 3600 * 1000).toISOString(),
  },
];

const STORAGE_PLANS_KEY = 'ttg_preview_bible_plans';
const STORAGE_BOOKMARKS_KEY = 'ttg_preview_bible_bookmarks';
const STORAGE_NOTES_KEY = 'ttg_preview_bible_notes';
const STORAGE_HISTORY_KEY = 'ttg_preview_bible_history';
const STORAGE_FONT_SIZE_KEY = 'ttg_preview_reader_font_size';

function readSession<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeSession<T>(key: string, value: T): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues
  }
}

function parsePlanReadings(raw: unknown): BiblePlanDayReading[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      day: Number(item.day ?? idx + 1),
      book: String(item.book ?? 'John'),
      chapter: Number(item.chapter ?? 1),
      summary: String(item.summary ?? ''),
    }));
}

export async function fetchBiblePlans(viewerId?: string | null): Promise<BibleReadingPlan[]> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    return readSession(STORAGE_PLANS_KEY, PREVIEW_READING_PLANS);
  }

  const { data: plansData, error } = await client
    .from('bible_reading_plans')
    .select('*')
    .order('total_days', { ascending: false });

  if (error) {
    throw error;
  }

  if (!plansData || plansData.length === 0) {
    return [];
  }

  const progressMap = new Map<
    string,
    { currentDay: number; completedDays: number[]; updatedAt: string }
  >();

  if (viewerId) {
    const { data: progressData, error: progressErr } = await client
      .from('user_reading_progress')
      .select('*')
      .eq('user_id', viewerId);
    if (progressErr) {
      throw progressErr;
    }
    for (const row of progressData ?? []) {
      progressMap.set(String(row.plan_id), {
        currentDay: Number(row.current_day ?? 1),
        completedDays: Array.isArray(row.completed_days)
          ? row.completed_days.map((d: unknown) => Number(d))
          : [],
        updatedAt: String(row.updated_at ?? new Date().toISOString()),
      });
    }
  }

  return plansData.map((row) => ({
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title),
    description: String(row.description ?? ''),
    totalDays: Number(row.total_days ?? 30),
    category: String(row.category ?? 'Study'),
    minutesPerDay: Number(row.minutes_per_day ?? 5),
    participantsCount: Number(row.participants_count ?? 0),
    dailyReadings: parsePlanReadings(row.daily_readings),
    progress: progressMap.get(String(row.id)) ?? null,
  }));
}

export async function joinOrAdvanceBiblePlan(
  viewerId: string | null | undefined,
  plan: BibleReadingPlan,
  markDayCompleted?: number,
): Promise<BibleReadingPlan[]> {
  const existingCompleted = plan.progress?.completedDays ?? [];
  const nextCompleted =
    typeof markDayCompleted === 'number'
      ? Array.from(new Set([...existingCompleted, markDayCompleted])).sort((a, b) => a - b)
      : existingCompleted;
  const nextDay =
    typeof markDayCompleted === 'number'
      ? Math.min(plan.totalDays, Math.max(plan.progress?.currentDay ?? 1, markDayCompleted + 1))
      : plan.progress?.currentDay ?? 1;

  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    const current = readSession(STORAGE_PLANS_KEY, PREVIEW_READING_PLANS);
    const next = current.map((item) =>
      item.id === plan.id
        ? {
            ...item,
            participantsCount: item.progress ? item.participantsCount : item.participantsCount + 1,
            progress: {
              currentDay: nextDay,
              completedDays: nextCompleted,
              updatedAt: new Date().toISOString(),
            },
          }
        : item,
    );
    writeSession(STORAGE_PLANS_KEY, next);
    return next;
  }

  if (!viewerId) {
    throw new Error('Please sign in to track reading plans.');
  }

  const { error } = await client.from('user_reading_progress').upsert(
    {
      user_id: viewerId,
      plan_id: plan.id,
      current_day: nextDay,
      completed_days: nextCompleted,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,plan_id' },
  );
  if (error) {
    throw new Error(error.message);
  }

  return fetchBiblePlans(viewerId);
}

export async function fetchBibleBookmarks(viewerId?: string | null): Promise<BibleBookmark[]> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    return readSession(STORAGE_BOOKMARKS_KEY, PREVIEW_BOOKMARKS);
  }
  if (!viewerId) {
    return [];
  }

  const { data, error } = await client
    .from('bible_bookmarks')
    .select('*')
    .eq('user_id', viewerId)
    .order('created_at', { ascending: false });

  if (error) {
    throw error;
  }

  return (data ?? []).map((row) => ({
    id: String(row.id),
    userId: String(row.user_id),
    bookName: String(row.book_name),
    chapter: Number(row.chapter),
    verse: row.verse === null || row.verse === undefined ? null : Number(row.verse),
    translation: (String(row.translation ?? 'WEB') as BibleTranslation) || 'WEB',
    excerpt:
      typeof row.excerpt === 'string' && row.excerpt.trim()
        ? row.excerpt
        : `${row.book_name} ${row.chapter}${row.verse ? `:${row.verse}` : ''}`,
    createdAt: String(row.created_at),
  }));
}

export async function toggleBibleBookmark(
  viewerId: string | null | undefined,
  payload: {
    bookName: string;
    chapter: number;
    verse: number | null;
    translation: BibleTranslation;
    excerpt?: string;
  },
): Promise<{ saved: boolean; bookmarks: BibleBookmark[] }> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    const current = readSession(STORAGE_BOOKMARKS_KEY, PREVIEW_BOOKMARKS);
    const existing = current.find(
      (b) =>
        b.bookName.toLowerCase() === payload.bookName.toLowerCase() &&
        b.chapter === payload.chapter &&
        b.verse === payload.verse,
    );
    const next = existing
      ? current.filter((b) => b.id !== existing.id)
      : [
          {
            id: `preview-bm-${Date.now()}`,
            userId: 'preview-self',
            bookName: payload.bookName,
            chapter: payload.chapter,
            verse: payload.verse,
            translation: payload.translation,
            excerpt:
              payload.excerpt ??
              `${payload.bookName} ${payload.chapter}${payload.verse ? `:${payload.verse}` : ''}`,
            createdAt: new Date().toISOString(),
          },
          ...current,
        ];
    writeSession(STORAGE_BOOKMARKS_KEY, next);
    return { saved: !existing, bookmarks: next };
  }

  if (!viewerId) {
    throw new Error('Please sign in to save Bible bookmarks.');
  }

  let matchQuery = client
    .from('bible_bookmarks')
    .select('id')
    .eq('user_id', viewerId)
    .eq('book_name', payload.bookName)
    .eq('chapter', payload.chapter);

  matchQuery =
    payload.verse === null
      ? matchQuery.is('verse', null)
      : matchQuery.eq('verse', payload.verse);

  const { data: existing, error: matchErr } = await matchQuery.maybeSingle();
  if (matchErr) throw new Error(matchErr.message);

  if (existing?.id) {
    const { error } = await client
      .from('bible_bookmarks')
      .delete()
      .eq('id', existing.id)
      .eq('user_id', viewerId);
    if (error) throw new Error(error.message);
    return { saved: false, bookmarks: await fetchBibleBookmarks(viewerId) };
  }

  const { error } = await client.from('bible_bookmarks').insert({
    user_id: viewerId,
    book_name: payload.bookName,
    chapter: payload.chapter,
    verse: payload.verse,
    translation: payload.translation,
    excerpt: (payload.excerpt ?? '').trim(),
  });
  if (error) throw new Error(error.message);

  return { saved: true, bookmarks: await fetchBibleBookmarks(viewerId) };
}

export async function removeBibleBookmark(
  viewerId: string | null | undefined,
  bookmarkId: string,
): Promise<BibleBookmark[]> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    const current = readSession(STORAGE_BOOKMARKS_KEY, PREVIEW_BOOKMARKS);
    const next = current.filter((b) => b.id !== bookmarkId);
    writeSession(STORAGE_BOOKMARKS_KEY, next);
    return next;
  }

  if (!viewerId) {
    throw new Error('Please sign in to remove Bible bookmarks.');
  }
  if (bookmarkId.startsWith('preview-')) {
    throw new Error('Preview bookmarks cannot be modified in live mode.');
  }

  const { error } = await client
    .from('bible_bookmarks')
    .delete()
    .eq('id', bookmarkId)
    .eq('user_id', viewerId);
  if (error) throw new Error(error.message);
  return fetchBibleBookmarks(viewerId);
}

export async function fetchBibleNotes(
  viewerId?: string | null,
  bookName?: string,
  chapter?: number,
): Promise<BibleNote[]> {
  const filterNotes = (list: BibleNote[]) =>
    bookName && typeof chapter === 'number'
      ? list.filter(
          (n) => n.bookName.toLowerCase() === bookName.toLowerCase() && n.chapter === chapter,
        )
      : list;

  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    return filterNotes(readSession(STORAGE_NOTES_KEY, PREVIEW_NOTES));
  }
  if (!viewerId) {
    return [];
  }

  let query = client
    .from('bible_notes')
    .select('*')
    .eq('user_id', viewerId)
    .order('created_at', { ascending: false });

  if (bookName && typeof chapter === 'number') {
    query = query.eq('book_name', bookName).eq('chapter', chapter);
  }

  const { data, error } = await query;
  if (error) {
    throw error;
  }

  return (data ?? []).map((row) => ({
    id: String(row.id),
    userId: String(row.user_id),
    bookName: String(row.book_name),
    chapter: Number(row.chapter),
    verse: row.verse === null || row.verse === undefined ? null : Number(row.verse),
    noteText: String(row.note_text),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at ?? row.created_at),
  }));
}

export async function createBibleNote(
  viewerId: string | null | undefined,
  input: {
    bookName: string;
    chapter: number;
    verse?: number | null;
    noteText: string;
  },
): Promise<BibleNote[]> {
  const parsed = bibleNoteSchema.parse(input);
  const client = supabase;

  if (!isSupabaseConfigured || !client) {
    const current = readSession(STORAGE_NOTES_KEY, PREVIEW_NOTES);
    const created: BibleNote = {
      id: `preview-note-${Date.now()}`,
      userId: 'preview-self',
      bookName: parsed.bookName,
      chapter: parsed.chapter,
      verse: parsed.verse ?? null,
      noteText: parsed.noteText,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const next = [created, ...current];
    writeSession(STORAGE_NOTES_KEY, next);
    return next.filter(
      (n) =>
        n.bookName.toLowerCase() === parsed.bookName.toLowerCase() &&
        n.chapter === parsed.chapter,
    );
  }

  if (!viewerId) {
    throw new Error('Please sign in to save study notes.');
  }

  const { error } = await client.from('bible_notes').insert({
    user_id: viewerId,
    book_name: parsed.bookName,
    chapter: parsed.chapter,
    verse: parsed.verse ?? null,
    note_text: parsed.noteText,
  });
  if (error) throw new Error(error.message);

  return fetchBibleNotes(viewerId, parsed.bookName, parsed.chapter);
}

export async function deleteBibleNote(
  viewerId: string | null | undefined,
  noteId: string,
): Promise<void> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    const current = readSession(STORAGE_NOTES_KEY, PREVIEW_NOTES);
    writeSession(
      STORAGE_NOTES_KEY,
      current.filter((n) => n.id !== noteId),
    );
    return;
  }

  if (!viewerId) {
    throw new Error('Please sign in to delete study notes.');
  }
  if (noteId.startsWith('preview-')) {
    throw new Error('Preview notes cannot be deleted in live mode.');
  }

  const { error } = await client
    .from('bible_notes')
    .delete()
    .eq('id', noteId)
    .eq('user_id', viewerId);
  if (error) throw new Error(error.message);
}

export async function fetchBibleHistory(viewerId?: string | null): Promise<BibleHistoryEntry[]> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    return readSession(STORAGE_HISTORY_KEY, PREVIEW_HISTORY);
  }
  if (!viewerId) {
    return [];
  }

  const { data, error } = await client
    .from('bible_history')
    .select('*')
    .eq('user_id', viewerId)
    .order('read_at', { ascending: false })
    .limit(30);

  if (error) {
    throw error;
  }

  return (data ?? []).map((row) => {
    const rawTrans = String(row.translation ?? 'WEB');
    const translation: BibleTranslation =
      rawTrans === 'BSB' || rawTrans === 'WEB' || rawTrans === 'KJV' || rawTrans === 'ASV'
        ? rawTrans
        : 'WEB';
    return {
      id: String(row.id),
      userId: String(row.user_id),
      bookName: String(row.book_name),
      chapter: Number(row.chapter),
      translation,
      readAt: String(row.read_at),
    };
  });
}

export async function logBibleChapterHistory(
  viewerId: string | null | undefined,
  bookName: string,
  chapter: number,
  translation: BibleTranslation = 'WEB',
): Promise<BibleHistoryEntry[]> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    const current = readSession(STORAGE_HISTORY_KEY, PREVIEW_HISTORY);
    const latest = current[0];
    if (
      latest &&
      latest.bookName.toLowerCase() === bookName.toLowerCase() &&
      latest.chapter === chapter &&
      latest.translation === translation
    ) {
      return current;
    }
    const next: BibleHistoryEntry[] = [
      {
        id: `preview-hist-${Date.now()}`,
        userId: 'preview-self',
        bookName,
        chapter,
        translation,
        readAt: new Date().toISOString(),
      },
      ...current.slice(0, 29),
    ];
    writeSession(STORAGE_HISTORY_KEY, next);
    return next;
  }

  if (!viewerId) {
    return [];
  }

  // Avoid duplicate consecutive logs on simple re-renders within the same session
  const { data: latestRows, error: latestErr } = await client
    .from('bible_history')
    .select('book_name, chapter, translation, read_at')
    .eq('user_id', viewerId)
    .order('read_at', { ascending: false })
    .limit(1);

  if (latestErr) throw latestErr;

  const latest = latestRows?.[0];
  if (
    latest &&
    String(latest.book_name).toLowerCase() === bookName.toLowerCase() &&
    Number(latest.chapter) === chapter &&
    String(latest.translation ?? 'WEB') === translation &&
    Date.now() - new Date(String(latest.read_at)).getTime() < 5 * 60 * 1000
  ) {
    return fetchBibleHistory(viewerId);
  }

  const { error: insertErr } = await client.from('bible_history').insert({
    user_id: viewerId,
    book_name: bookName,
    chapter,
    translation,
  });
  if (insertErr) throw insertErr;

  return fetchBibleHistory(viewerId);
}

export function getSavedReaderFontSize(initial?: 'sm' | 'md' | 'lg'): 'sm' | 'md' | 'lg' {
  const fromSession = readSession<'sm' | 'md' | 'lg' | null>(STORAGE_FONT_SIZE_KEY, null);
  return fromSession ?? initial ?? 'md';
}

export async function saveReaderFontSizePreference(
  viewerId: string | null | undefined,
  fontSize: 'sm' | 'md' | 'lg',
): Promise<void> {
  const client = supabase;
  if (!isSupabaseConfigured || !client || !viewerId) {
    writeSession(STORAGE_FONT_SIZE_KEY, fontSize);
    return;
  }

  const { error } = await client
    .from('user_preferences')
    .update({ reader_font_size: fontSize, updated_at: new Date().toISOString() })
    .eq('user_id', viewerId);

  if (error) throw error;
  writeSession(STORAGE_FONT_SIZE_KEY, fontSize);
}

export function computeBibleStudyStats(
  history: BibleHistoryEntry[],
  notes: BibleNote[],
  plans: BibleReadingPlan[],
): {
  uniqueChaptersCount: number;
  streakDays: number;
  notesCount: number;
  activePlan: BibleReadingPlan | null;
} {
  const uniqueChapters = new Set(
    history.map((entry) => `${entry.bookName.toLowerCase()}:${entry.chapter}`),
  );
  const uniqueDays = new Set(
    history.map((entry) => new Date(entry.readAt).toISOString().slice(0, 10)),
  );
  const activePlan =
    plans.find((plan) => plan.progress && plan.progress.completedDays.length > 0) ??
    plans.find((plan) => plan.progress !== null) ??
    plans[0] ??
    null;

  return {
    uniqueChaptersCount: Math.max(uniqueChapters.size, history.length > 0 ? uniqueChapters.size : 0),
    streakDays: Math.max(uniqueDays.size, history.length > 0 ? 1 : 0),
    notesCount: notes.length,
    activePlan,
  };
}
