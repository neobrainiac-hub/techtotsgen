/**
 * The verse of the day. A fixed library (Berean Standard Bible) means every
 * day gets a different verse and the verse still shows correctly offline —
 * the online Bible API only upgrades it with audio and chapter context.
 */

export interface DailyVerse {
  bookName: string;
  bookSlug: string;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  reference: string;
  translation: 'BSB';
  text: string;
}

type VerseSeed = Omit<DailyVerse, 'reference' | 'translation'>;

const VERSE_LIBRARY: VerseSeed[] = [
  {
    bookName: 'Proverbs',
    bookSlug: 'proverbs',
    chapter: 3,
    verseStart: 5,
    verseEnd: 6,
    text: 'Trust in the LORD with all your heart, and lean not on your own understanding; in all your ways acknowledge Him, and He will make your paths straight.',
  },
  {
    bookName: 'Psalms',
    bookSlug: 'psalms',
    chapter: 23,
    verseStart: 1,
    verseEnd: 3,
    text: 'The LORD is my shepherd; I shall not want. He makes me lie down in green pastures; He leads me beside quiet waters. He restores my soul; He guides me in the paths of righteousness for the sake of His name.',
  },
  {
    bookName: 'John',
    bookSlug: 'john',
    chapter: 15,
    verseStart: 5,
    verseEnd: 5,
    text: 'I am the vine and you are the branches. The one who remains in Me, and I in him, will bear much fruit. For apart from Me you can do nothing.',
  },
  {
    bookName: 'Philippians',
    bookSlug: 'philippians',
    chapter: 4,
    verseStart: 6,
    verseEnd: 7,
    text: 'Be anxious for nothing, but in every situation, by prayer and petition, with thanksgiving, present your requests to God. And the peace of God, which surpasses all understanding, will guard your hearts and your minds in Christ Jesus.',
  },
  {
    bookName: 'Joshua',
    bookSlug: 'joshua',
    chapter: 1,
    verseStart: 9,
    verseEnd: 9,
    text: 'Have I not commanded you? Be strong and courageous. Do not be afraid or discouraged, for the LORD your God is with you wherever you go.',
  },
  {
    bookName: 'Isaiah',
    bookSlug: 'isaiah',
    chapter: 40,
    verseStart: 31,
    verseEnd: 31,
    text: 'But those who wait upon the LORD will renew their strength; they will mount up with wings like eagles; they will run and not grow weary; they will walk and not faint.',
  },
  {
    bookName: 'James',
    bookSlug: 'james',
    chapter: 1,
    verseStart: 5,
    verseEnd: 5,
    text: 'Now if any of you lacks wisdom, he should ask God, who gives generously to all without finding fault, and it will be given to him.',
  },
  {
    bookName: 'Romans',
    bookSlug: 'romans',
    chapter: 8,
    verseStart: 28,
    verseEnd: 28,
    text: 'And we know that God works all things together for the good of those who love Him, who are called according to His purpose.',
  },
  {
    bookName: 'Jeremiah',
    bookSlug: 'jeremiah',
    chapter: 29,
    verseStart: 11,
    verseEnd: 11,
    text: 'For I know the plans I have for you, declares the LORD, plans to prosper you and not to harm you, plans to give you hope and a future.',
  },
  {
    bookName: 'Psalms',
    bookSlug: 'psalms',
    chapter: 46,
    verseStart: 1,
    verseEnd: 1,
    text: 'God is our refuge and strength, an ever-present help in times of trouble.',
  },
  {
    bookName: 'Matthew',
    bookSlug: 'matthew',
    chapter: 11,
    verseStart: 28,
    verseEnd: 28,
    text: 'Come to Me, all you who are weary and burdened, and I will give you rest.',
  },
  {
    bookName: '1 Corinthians',
    bookSlug: '1-corinthians',
    chapter: 13,
    verseStart: 4,
    verseEnd: 7,
    text: 'Love is patient, love is kind. It does not envy, it does not boast, it is not proud. It is not rude, it is not self-seeking, it is not easily angered, it keeps no account of wrongs. Love takes no pleasure in evil, but rejoices in the truth. It bears all things, believes all things, hopes all things, endures all things.',
  },
  {
    bookName: 'Galatians',
    bookSlug: 'galatians',
    chapter: 5,
    verseStart: 22,
    verseEnd: 23,
    text: 'But the fruit of the Spirit is love, joy, peace, patience, kindness, goodness, faithfulness, gentleness, and self-control. Against such things there is no law.',
  },
  {
    bookName: 'Ephesians',
    bookSlug: 'ephesians',
    chapter: 2,
    verseStart: 8,
    verseEnd: 9,
    text: 'For it is by grace you have been saved through faith, and this not from yourselves; it is the gift of God, not by works, so that no one can boast.',
  },
  {
    bookName: 'Hebrews',
    bookSlug: 'hebrews',
    chapter: 11,
    verseStart: 1,
    verseEnd: 1,
    text: 'Now faith is the assurance of what we hope for and the certainty of what we do not see.',
  },
  {
    bookName: 'Psalms',
    bookSlug: 'psalms',
    chapter: 119,
    verseStart: 105,
    verseEnd: 105,
    text: 'Your word is a lamp to my feet and a light to my path.',
  },
  {
    bookName: 'Proverbs',
    bookSlug: 'proverbs',
    chapter: 16,
    verseStart: 3,
    verseEnd: 3,
    text: 'Commit your works to the LORD and your plans will be achieved.',
  },
  {
    bookName: 'Isaiah',
    bookSlug: 'isaiah',
    chapter: 41,
    verseStart: 10,
    verseEnd: 10,
    text: 'Do not fear, for I am with you; do not be dismayed, for I am your God. I will strengthen you and help you; I will uphold you with My righteous right hand.',
  },
  {
    bookName: 'Matthew',
    bookSlug: 'matthew',
    chapter: 6,
    verseStart: 33,
    verseEnd: 33,
    text: 'But seek first the kingdom of God and His righteousness, and all these things will be added unto you.',
  },
  {
    bookName: 'Romans',
    bookSlug: 'romans',
    chapter: 12,
    verseStart: 2,
    verseEnd: 2,
    text: 'Do not be conformed to this world, but be transformed by the renewing of your mind. Then you will be able to test and approve what is the good, pleasing, and perfect will of God.',
  },
  {
    bookName: '2 Timothy',
    bookSlug: '2-timothy',
    chapter: 1,
    verseStart: 7,
    verseEnd: 7,
    text: 'For God has not given us a spirit of fear, but of power, love, and self-control.',
  },
  {
    bookName: 'Psalms',
    bookSlug: 'psalms',
    chapter: 34,
    verseStart: 8,
    verseEnd: 8,
    text: 'Taste and see that the LORD is good; blessed is the man who takes refuge in Him.',
  },
  {
    bookName: 'John',
    bookSlug: 'john',
    chapter: 3,
    verseStart: 16,
    verseEnd: 16,
    text: 'For God so loved the world that He gave His one and only Son, that everyone who believes in Him shall not perish but have eternal life.',
  },
  {
    bookName: 'Philippians',
    bookSlug: 'philippians',
    chapter: 4,
    verseStart: 13,
    verseEnd: 13,
    text: 'I can do all things through Christ who gives me strength.',
  },
  {
    bookName: 'Colossians',
    bookSlug: 'colossians',
    chapter: 3,
    verseStart: 23,
    verseEnd: 23,
    text: 'Whatever you do, work at it with your whole heart, as working for the Lord and not for men.',
  },
  {
    bookName: '1 Peter',
    bookSlug: '1-peter',
    chapter: 5,
    verseStart: 7,
    verseEnd: 7,
    text: 'Cast all your anxiety on Him, because He cares for you.',
  },
  {
    bookName: 'Psalms',
    bookSlug: 'psalms',
    chapter: 37,
    verseStart: 4,
    verseEnd: 4,
    text: 'Delight yourself in the LORD, and He will give you the desires of your heart.',
  },
  {
    bookName: 'Micah',
    bookSlug: 'micah',
    chapter: 6,
    verseStart: 8,
    verseEnd: 8,
    text: 'He has shown you, O man, what is good. And what does the LORD require of you but to act justly, to love mercy, and to walk humbly with your God?',
  },
  {
    bookName: 'Lamentations',
    bookSlug: 'lamentations',
    chapter: 3,
    verseStart: 22,
    verseEnd: 23,
    text: 'Because of the LORD’s loving devotion we are not consumed, for His mercies never fail. They are new every morning; great is Your faithfulness.',
  },
  {
    bookName: 'Hebrews',
    bookSlug: 'hebrews',
    chapter: 13,
    verseStart: 8,
    verseEnd: 8,
    text: 'Jesus Christ is the same yesterday and today and forever.',
  },
  {
    bookName: 'Psalms',
    bookSlug: 'psalms',
    chapter: 27,
    verseStart: 1,
    verseEnd: 1,
    text: 'The LORD is my light and my salvation—whom shall I fear? The LORD is the stronghold of my life—whom shall I dread?',
  },
];

function formatReference(seed: VerseSeed): string {
  const verses =
    seed.verseStart === seed.verseEnd
      ? `${seed.verseStart}`
      : `${seed.verseStart}–${seed.verseEnd}`;
  return `${seed.bookName} ${seed.chapter}:${verses}`;
}

/** Local calendar day, so a verse changes at the member's midnight. */
export function getLocalDayKey(date: Date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function getDayOfYear(date: Date = new Date()): number {
  const startOfYear = Date.UTC(date.getFullYear(), 0, 1);
  const current = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((current - startOfYear) / 86400000);
}

/** The verse for a given day; deterministic, so every screen agrees. */
export function getDailyVerseForDate(date: Date = new Date()): DailyVerse {
  const index = getDayOfYear(date) % VERSE_LIBRARY.length;
  const seed = VERSE_LIBRARY[index];
  return {
    ...seed,
    reference: formatReference(seed),
    translation: 'BSB',
  };
}

export function getDailyVerseLibrarySize(): number {
  return VERSE_LIBRARY.length;
}

/** Short version for notification bodies and compact banners. */
export function shortenVerseText(text: string, maxLength = 120): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLength) return trimmed;
  const cut = trimmed.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}
