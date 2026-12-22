import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

function read(relativePath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relativePath), 'utf8');
}

test('static migration 016 checks: message editing, deletion and media', () => {
  const sql = read('supabase/migrations/016_message_edit_delete_forward.sql');
  const sqlNoComments = sql.replace(/--.*$/gm, '');

  // 1. Unsafe constructs stay out of the migration
  assert.equal(
    /\bdrop\b[\s\S]{0,80}\bcascade\b/i.test(sqlNoComments),
    false,
    'Migration 016 must not use DROP ... CASCADE',
  );
  assert.equal(
    /\bgrant\s+all\b/i.test(sqlNoComments),
    false,
    'Migration 016 must not grant ALL privileges',
  );

  // 2. Edit / delete / attachment metadata columns
  assert.match(
    sqlNoComments,
    /alter\s+table\s+public\.messages[\s\S]*add\s+column\s+if\s+not\s+exists\s+edited_at/i,
    'messages must gain an edited_at column',
  );
  assert.match(
    sqlNoComments,
    /alter\s+table\s+public\.messages[\s\S]*add\s+column\s+if\s+not\s+exists\s+deleted_at/i,
    'messages must gain a deleted_at column',
  );
  assert.match(
    sqlNoComments,
    /add\s+column\s+if\s+not\s+exists\s+attachment_kind\s+text/i,
    'messages must gain an attachment_kind column',
  );
  assert.match(
    sqlNoComments,
    /check\s*\(\s*attachment_kind\s+is\s+null\s+or\s+attachment_kind\s+in\s*\(\s*'image'\s*,\s*'video'\s*,\s*'audio'\s*\)\s*\)/i,
    'attachment_kind must be limited to image, video or audio',
  );

  // 3. Only the sender can edit or delete their own message
  assert.match(
    sqlNoComments,
    /create\s+policy\s+"messages_update_own"\s+on\s+public\.messages\s+for\s+update\s+using\s*\(\s*auth\.uid\(\)\s*=\s*sender_id\s*\)\s*with\s+check\s*\(\s*auth\.uid\(\)\s*=\s*sender_id\s*\)/i,
    'Editing must be limited to the sender',
  );
  assert.match(
    sqlNoComments,
    /create\s+policy\s+"messages_delete_own"\s+on\s+public\.messages\s+for\s+delete\s+using\s*\(\s*auth\.uid\(\)\s*=\s*sender_id\s*\)/i,
    'Deleting must be limited to the sender',
  );

  // 4. Column-level update grant keeps content editable but the row anchored
  assert.match(
    sqlNoComments,
    /grant\s+update\s*\(\s*body\s*,\s*attachment_url\s*,\s*attachment_kind\s*,\s*edited_at\s*,\s*deleted_at\s*\)\s+on\s+table\s+public\.messages\s+to\s+authenticated/i,
    'Authenticated senders may only update message content columns',
  );
  assert.equal(
    /grant\s+update\s+on\s+table\s+public\.messages/i.test(sqlNoComments),
    false,
    'Table-wide update grant would let a sender move a message between conversations',
  );
});
