import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

function read(relativePath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relativePath), 'utf8');
}

test('static migration 014 checks: message notifications and unread badges', () => {
  const sql = read('supabase/migrations/014_message_notifications_and_badges.sql');
  const sqlNoComments = sql.replace(/--.*$/gm, '');

  // 1. Unsafe constructs stay out of the migration
  assert.equal(
    /\bdrop\b[\s\S]{0,80}\bcascade\b/i.test(sqlNoComments),
    false,
    'Migration 014 must not use DROP ... CASCADE',
  );
  assert.equal(
    /\bgrant\s+all\b/i.test(sqlNoComments),
    false,
    'Migration 014 must not grant ALL privileges',
  );

  // 2. SECURITY DEFINER functions declare a safe search_path
  const secDefBlocks = sqlNoComments.split(/security\s+definer/gi);
  assert.equal(secDefBlocks.length - 1, 2, 'Expected exactly 2 SECURITY DEFINER functions');
  for (let i = 1; i < secDefBlocks.length; i += 1) {
    assert.match(
      secDefBlocks[i].slice(0, 120),
      /set\s+search_path\s*=\s*pg_catalog,\s*public\b/i,
      `SECURITY DEFINER function #${i} must set search_path = pg_catalog, public`,
    );
  }

  // 3. Message inserts fan out notifications to other participants only
  assert.match(
    sqlNoComments,
    /create\s+trigger\s+trg_notify_message_recipients\s+after\s+insert\s+on\s+public\.messages/i,
    'A message-insert trigger must create notifications',
  );
  assert.match(
    sqlNoComments,
    /insert\s+into\s+public\.notifications[\s\S]*from\s+public\.conversation_participants/i,
    'Notifications must be created for the conversation participants',
  );
  assert.match(
    sqlNoComments,
    /cp\.user_id\s*<>\s*new\.sender_id/i,
    'A sender must not be notified about their own message',
  );
  assert.match(
    sqlNoComments,
    /cp\.request_status\s*<>\s*'declined'/i,
    'Declined participants must not be notified',
  );

  // 4. Unread badge counter is callable by signed-in members only
  assert.match(
    sqlNoComments,
    /create\s+or\s+replace\s+function\s+public\.get_unread_message_count\(\)/i,
    'get_unread_message_count() must exist',
  );
  assert.match(
    sqlNoComments,
    /revoke\s+all\s+on\s+function\s+public\.get_unread_message_count\(\)\s+from\s+public,\s*anon/i,
    'Anonymous callers must not read another member count',
  );
  assert.match(
    sqlNoComments,
    /grant\s+execute\s+on\s+function\s+public\.get_unread_message_count\(\)\s+to\s+authenticated/i,
    'Signed-in members must be able to read their unread count',
  );
  assert.match(
    sqlNoComments,
    /alter\s+publication\s+supabase_realtime\s+add\s+table\s+public\.notifications/i,
    'Notifications must stream over realtime for live badges',
  );
});

test('notification wiring: bell opens notifications and chat icons show unread messages', () => {
  const topBar = read('src/components/layout/TopUtilityBar.tsx');
  const router = read('src/routes/AppRouter.tsx');
  const sidebar = read('src/components/layout/AppSidebar.tsx');
  const mobileNav = read('src/components/layout/MobileBottomNav.tsx');
  const service = read('src/services/notificationsService.ts');

  // The bell must open the notification centre, not the message inbox.
  const bellButton = topBar.match(/onClick=\{\(\) => navigate\('([^']+)'\)\}[\s\S]{0,400}?name="notifications"/);
  assert.ok(bellButton, 'The notification bell button must be present');
  assert.equal(
    bellButton[1],
    '/notifications',
    'The notification bell must open /notifications',
  );
  assert.equal(
    /navigate\('\/messages'\)[\s\S]{0,200}?name="notifications"/.test(topBar),
    false,
    'The bell must not open the message inbox',
  );

  assert.match(
    router,
    /path="\/notifications"[\s\S]{0,160}<NotificationsPage \/>/,
    'The /notifications route must render NotificationsPage behind RequireAuth',
  );

  // Chat icons carry the unread message badge. The Chats destination owns it in
  // both navigation surfaces, so the badge cannot drift from the destination.
  const navConfig = read('src/components/layout/navigationConfig.ts');
  assert.match(
    navConfig,
    /id: 'chats',[\s\S]{0,260}tracksUnreadMessages: true/,
    'The Chats destination must be the one that owns the unread message badge',
  );
  assert.match(
    sidebar,
    /destination\.tracksUnreadMessages[\s\S]{0,200}UnreadBadge[\s\S]{0,80}count=\{unreadMessages\}/,
    'The sidebar Chats destination must show the unread message badge',
  );
  assert.match(
    mobileNav,
    /destination\.tracksUnreadMessages[\s\S]{0,200}UnreadBadge[\s\S]{0,80}count=\{unreadMessages\}/,
    'The mobile Chats destination must show the unread message badge',
  );

  // Reading a thread clears its badge and its message notifications.
  assert.match(
    service,
    /export async function markConversationRead\(/,
    'Opening a thread must record last_read_at',
  );
  assert.match(
    service,
    /reference_url', messageNotificationUrl\(conversationId\)/,
    'Opening a thread must clear its message notifications',
  );
  assert.match(
    service,
    /supabase\.rpc\('get_unread_message_count'\)/,
    'The unread message badge must read the database counter',
  );
});
