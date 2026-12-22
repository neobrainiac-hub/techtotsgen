import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

function read(relativePath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relativePath), 'utf8');
}

test('static migration 015 checks: message reactions and replies', () => {
  const sql = read('supabase/migrations/015_message_reactions_and_replies.sql');
  const sqlNoComments = sql.replace(/--.*$/gm, '');

  // 1. Unsafe constructs stay out of the migration
  assert.equal(
    /\bdrop\b[\s\S]{0,80}\bcascade\b/i.test(sqlNoComments),
    false,
    'Migration 015 must not use DROP ... CASCADE',
  );
  assert.equal(
    /\bgrant\s+all\b/i.test(sqlNoComments),
    false,
    'Migration 015 must not grant ALL privileges',
  );

  // 2. Reply target column and guard
  assert.match(
    sqlNoComments,
    /alter\s+table\s+public\.messages[\s\S]*add\s+column\s+if\s+not\s+exists\s+reply_to_message_id\s+uuid/i,
    'messages must gain a reply_to_message_id column',
  );
  assert.match(
    sqlNoComments,
    /create\s+trigger\s+trg_guard_message_reply_target\s+before\s+insert\s+on\s+public\.messages/i,
    'Replies must be validated against the same conversation',
  );

  // 3. SECURITY DEFINER helper declares a safe search_path
  const secDefBlocks = sqlNoComments.split(/security\s+definer/gi);
  assert.equal(secDefBlocks.length - 1, 1, 'Expected exactly 1 SECURITY DEFINER function');
  assert.match(
    secDefBlocks[1].slice(0, 120),
    /set\s+search_path\s*=\s*pg_catalog,\s*public\b/i,
    'SECURITY DEFINER function must set search_path = pg_catalog, public',
  );

  // 4. Reactions table, RLS and realtime
  assert.match(
    sqlNoComments,
    /create\s+table\s+if\s+not\s+exists\s+public\.message_reactions/i,
    'message_reactions table must exist',
  );
  assert.match(
    sqlNoComments,
    /unique\s*\(\s*message_id,\s*user_id,\s*emoji\s*\)/i,
    'A user can react once per emoji per message',
  );
  assert.match(
    sqlNoComments,
    /alter\s+table\s+public\.message_reactions\s+enable\s+row\s+level\s+security/i,
    'message_reactions must enable RLS',
  );
  assert.match(
    sqlNoComments,
    /revoke\s+all\s+on\s+table\s+public\.message_reactions\s+from\s+public,\s*anon/i,
    'Anonymous callers must not access reactions',
  );
  assert.match(
    sqlNoComments,
    /grant\s+select,\s*insert,\s*delete\s+on\s+table\s+public\.message_reactions\s+to\s+authenticated/i,
    'Signed-in members must manage reactions',
  );
  assert.match(
    sqlNoComments,
    /for\s+insert\s+with\s+check\s*\([\s\S]*auth\.uid\(\)\s*=\s*user_id/i,
    'Members may only insert their own reactions',
  );
  assert.match(
    sqlNoComments,
    /for\s+delete\s+using\s*\(auth\.uid\(\)\s*=\s*user_id\)/i,
    'Members may only delete their own reactions',
  );
  assert.match(
    sqlNoComments,
    /alter\s+publication\s+supabase_realtime\s+add\s+table\s+public\.message_reactions/i,
    'Reactions must stream over realtime',
  );
});

test('reaction and reply wiring: composer, bubbles and both chat pages', () => {
  const bubble = read('src/modules/messages/components/MessageBubble.tsx');
  const composer = read('src/modules/messages/components/ChatComposer.tsx');
  const inbox = read('src/modules/messages/pages/MessagesInboxPage.tsx');
  const group = read('src/modules/messages/pages/MessagesGroupPage.tsx');
  const service = read('src/services/messagesService.ts');

  assert.match(bubble, /QUICK_REACTIONS/, 'Bubble exposes quick reactions');
  assert.match(bubble, /onToggleReaction/, 'Bubble toggles reactions');
  assert.match(bubble, /onReply/, 'Bubble triggers reply');
  assert.match(bubble, /msg\.replyTo/, 'Bubble renders the quoted reply preview');
  assert.match(composer, /replyingTo/, 'Composer shows the reply banner');
  assert.match(composer, /onCancelReply/, 'Composer can cancel a reply');

  for (const [name, source] of [
    ['inbox', inbox],
    ['group', group],
  ] as const) {
    assert.match(source, /toggleMessageReaction/, `${name} page persists reactions`);
    assert.match(source, /applyReactionToggle/, `${name} page toggles reactions optimistically`);
    assert.match(source, /setReplyingTo/, `${name} page tracks the reply target`);
    assert.match(source, /replyToMessageId/, `${name} page sends the reply target`);
    assert.match(source, /onToggleReaction=/, `${name} page wires reaction handler`);
    assert.match(source, /onReply=/, `${name} page wires reply handler`);
    assert.match(source, /replyingTo=\{/, `${name} page shows the reply banner`);
  }

  assert.match(
    service,
    /export\s+async\s+function\s+toggleMessageReaction/,
    'Service persists reaction toggles',
  );
  assert.match(service, /reply_to_message_id/, 'Service sends and reads reply targets');
  assert.match(service, /message_reactions\(emoji, user_id\)/, 'Service reads reactions');
  assert.match(
    service,
    /table:\s*'message_reactions'/,
    'Service subscribes to live reaction changes',
  );
});
