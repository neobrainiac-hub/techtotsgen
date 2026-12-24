import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

function read(relativePath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relativePath), 'utf8');
}

test('static migration 020 checks: per-chat nicknames', () => {
  const sql = read('supabase/migrations/020_conversation_nicknames.sql');
  const sqlNoComments = sql.replace(/--.*$/gm, '');

  assert.equal(
    /\bdrop\b[\s\S]{0,80}\bcascade\b/i.test(sqlNoComments),
    false,
    'Migration 020 must not use DROP ... CASCADE',
  );
  assert.equal(
    /\bgrant\s+all\b/i.test(sqlNoComments),
    false,
    'Migration 020 must not grant ALL privileges',
  );
  assert.match(
    sqlNoComments,
    /create\s+table\s+if\s+not\s+exists\s+public\.conversation_nicknames/i,
    'conversation_nicknames table must exist',
  );
  assert.match(
    sqlNoComments,
    /primary\s+key\s*\(\s*conversation_id,\s*target_user_id\s*\)/i,
    'One nickname per person per conversation',
  );
  assert.match(
    sqlNoComments,
    /alter\s+table\s+public\.conversation_nicknames\s+enable\s+row\s+level\s+security/i,
    'Nickname table must enable RLS',
  );
  for (const op of ['select', 'insert', 'update', 'delete']) {
    assert.match(
      sqlNoComments,
      new RegExp(`create policy "conversation_nicknames_${op}_member"`, 'i'),
      `Nickname table must define a ${op} policy`,
    );
  }
  assert.match(
    sqlNoComments,
    /is_conversation_member\(conversation_id,\s*auth\.uid\(\)\)/i,
    'Nicknames are scoped to members of the conversation',
  );
});

test('nickname wiring: chat service, inbox and bubble changes', () => {
  const service = read('src/services/messagesService.ts');
  const inbox = read('src/modules/messages/pages/MessagesInboxPage.tsx');
  const bubble = read('src/modules/messages/components/MessageBubble.tsx');

  assert.match(service, /export async function updateConversationNickname/);
  assert.match(service, /from\('conversation_nicknames'\)/);
  assert.match(inbox, /updateConversationNickname/);
  assert.match(inbox, /aria-label="Edit nickname"/);
  assert.match(bubble, /export function formatClockTime/);
  assert.match(bubble, /formatClockTime\(msg\.createdAt\)/);
});
