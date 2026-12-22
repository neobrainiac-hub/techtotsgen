import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  formatStoryTimeLeft,
  groupStories,
  isStoryActive,
  STORY_LIFETIME_HOURS,
  STORY_MAX_IMAGE_BYTES,
  STORY_MAX_VIDEO_BYTES,
  storyMediaError,
  storyMediaTypeForFile,
  type StoryItem,
} from '../src/services/storiesService.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

function read(relativePath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relativePath), 'utf8');
}

test('static migration 017 checks: 24-hour photo and video stories', () => {
  const sql = read('supabase/migrations/017_story_media_24h.sql');
  const sqlNoComments = sql.replace(/--.*$/gm, '');

  // 1. Unsafe constructs stay out of the migration
  assert.equal(
    /\bdrop\b[\s\S]{0,80}\bcascade\b/i.test(sqlNoComments),
    false,
    'Migration 017 must not use DROP ... CASCADE',
  );
  assert.equal(
    /\bgrant\s+all\b/i.test(sqlNoComments),
    false,
    'Migration 017 must not grant ALL privileges',
  );

  // 2. Stories are photo/video only
  assert.match(
    sqlNoComments,
    /create\s+table\s+if\s+not\s+exists\s+public\.stories/i,
    'A stories table must exist',
  );
  assert.match(
    sqlNoComments,
    /media_type\s+text\s+not\s+null\s+check\s*\(\s*media_type\s+in\s*\(\s*'image'\s*,\s*'video'\s*\)\s*\)/i,
    'media_type must be constrained to image or video',
  );

  // 3. Expiry is enforced by the table, at exactly 24 hours
  assert.match(
    sqlNoComments,
    /expires_at\s+timestamptz\s+not\s+null\s+default\s*\(\s*now\(\)\s*\+\s*interval\s+'24 hours'\s*\)/i,
    'expires_at must default to 24 hours after posting',
  );
  assert.match(
    sqlNoComments,
    /check\s*\(\s*expires_at\s*>\s*created_at[\s\S]{0,80}expires_at\s*<=\s*created_at\s*\+\s*interval\s+'24 hours'/i,
    'A story may never live longer than 24 hours',
  );

  // 4. Expired stories are unreadable, writes stay with the author
  assert.match(sqlNoComments, /alter\s+table\s+public\.stories\s+enable\s+row\s+level\s+security/i);
  assert.match(
    sqlNoComments,
    /create\s+policy\s+"stories_active_read"[\s\S]{0,160}expires_at\s*>\s*now\(\)/i,
    'Reads must be limited to unexpired stories',
  );
  assert.match(
    sqlNoComments,
    /create\s+policy\s+"stories_author_insert"[\s\S]{0,120}author_id\s*=\s*auth\.uid\(\)/i,
    'Only the author may insert a story',
  );
  assert.match(
    sqlNoComments,
    /create\s+policy\s+"stories_author_delete"[\s\S]{0,120}author_id\s*=\s*auth\.uid\(\)/i,
    'Only the author may delete a story',
  );

  // 5. Signed-in members get table privileges; anonymous visitors do not
  assert.match(
    sqlNoComments,
    /grant\s+select\s*,\s*insert\s*,\s*delete\s+on\s+public\.stories\s+to\s+authenticated/i,
    'Signed-in members need select/insert/delete grants on stories',
  );
  assert.equal(
    /grant[\s\S]{0,80}\bon\s+public\.stories\s+to\s+anon\b/i.test(sqlNoComments),
    false,
    'Anonymous visitors must not receive stories privileges',
  );

  // 6. Story media bucket follows the post-media pattern
  assert.match(
    sqlNoComments,
    /values\s*\(\s*'story-media'\s*,\s*'story-media'\s*,\s*true\s*\)/i,
    'The story-media bucket must be created',
  );
  assert.match(
    sqlNoComments,
    /bucket_id\s*=\s*'story-media'[\s\S]{0,160}auth\.role\(\)\s*=\s*'authenticated'[\s\S]{0,120}\(storage\.foldername\(name\)\)\[1\]\s*=\s*auth\.uid\(\)::text/i,
    'Story uploads must be limited to the member folder',
  );
});

test('story file validation accepts photos and videos only', () => {
  assert.equal(storyMediaTypeForFile({ type: 'image/jpeg', size: 1024 } as File), 'image');
  assert.equal(storyMediaTypeForFile({ type: 'image/webp', size: 1024 } as File), 'image');
  assert.equal(storyMediaTypeForFile({ type: 'video/mp4', size: 1024 } as File), 'video');
  assert.equal(storyMediaTypeForFile({ type: 'video/webm', size: 1024 } as File), 'video');
  assert.equal(storyMediaTypeForFile({ type: 'application/pdf', size: 1024 } as File), null);
  assert.equal(storyMediaTypeForFile({ type: 'text/plain', size: 1024 } as File), null);

  assert.equal(
    storyMediaError({ type: 'application/pdf', size: 1024 } as File),
    'Stories only accept a photo (JPG, PNG, WebP, GIF) or a video (MP4, WebM, MOV).',
  );
  assert.equal(storyMediaError({ type: 'image/png', size: STORY_MAX_IMAGE_BYTES } as File), null);
  assert.equal(
    storyMediaError({ type: 'image/png', size: STORY_MAX_IMAGE_BYTES + 1 } as File),
    'Story photos must be 10 MB or smaller.',
  );
  assert.equal(storyMediaError({ type: 'video/mp4', size: STORY_MAX_VIDEO_BYTES } as File), null);
  assert.equal(
    storyMediaError({ type: 'video/mp4', size: STORY_MAX_VIDEO_BYTES + 1 } as File),
    'Story videos must be 50 MB or smaller.',
  );
});

test('story expiry helpers report the 24-hour lifetime', () => {
  assert.equal(STORY_LIFETIME_HOURS, 24);

  const now = Date.parse('2026-12-22T04:00:00.000Z');
  const inTwelveHours = new Date(now + 12 * 3_600_000).toISOString();
  const twoHoursAgo = new Date(now - 2 * 3_600_000).toISOString();

  assert.equal(isStoryActive(inTwelveHours, now), true);
  assert.equal(isStoryActive(twoHoursAgo, now), false);
  assert.equal(formatStoryTimeLeft(inTwelveHours, now), '12h left');
  assert.equal(formatStoryTimeLeft(new Date(now + 20 * 60_000).toISOString(), now), '20m left');
  assert.equal(formatStoryTimeLeft(twoHoursAgo, now), 'Expired');
});

test('groupStories groups per author, newest author first', () => {
  const base = {
    mediaUrl: 'https://example.com/story.jpg',
    mediaType: 'image' as const,
    expiresAt: new Date(Date.now() + 24 * 3_600_000).toISOString(),
  };
  const author = { id: 'a1', displayName: 'Amara Okafor', username: 'amara', avatarUrl: null };
  const other = { id: 'a2', displayName: 'David Kim', username: 'david', avatarUrl: null };

  const items: StoryItem[] = [
    { ...base, id: 's2', authorId: 'a1', author, createdAt: '2026-12-22T02:00:00.000Z' },
    { ...base, id: 's3', authorId: 'a2', author: other, createdAt: '2026-12-22T03:00:00.000Z' },
    { ...base, id: 's1', authorId: 'a1', author, createdAt: '2026-12-22T01:00:00.000Z' },
  ];

  const groups = groupStories(items);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].authorId, 'a2');
  assert.equal(groups[1].authorId, 'a1');
  assert.deepEqual(
    groups[1].stories.map((story) => story.id),
    ['s1', 's2'],
  );
});

test('story UI is wired to the 24-hour story flow', () => {
  const modal = read('src/modules/home/components/CreateStoryModal.tsx');
  const strip = read('src/modules/home/components/StoryStrip.tsx');
  const router = read('src/routes/AppRouter.tsx');

  assert.match(
    modal,
    /accept="image\/jpeg,image\/png,image\/webp,image\/gif,video\/mp4,video\/webm,video\/quicktime"/,
    'The story composer must accept photos and videos only',
  );
  assert.match(modal, /expires in 24 hours/i, 'The composer must say the story expires in 24 hours');
  assert.match(strip, /to=\{`\/stories\/\$\{ownGroup\.authorId\}`\}/, 'Own story opens the viewer');
  assert.match(strip, /to=\{`\/stories\/\$\{group\.authorId\}`\}/, 'Member stories open the viewer');
  assert.match(router, /path="\/stories\/:authorId"/, 'The story viewer route must be registered');
});
