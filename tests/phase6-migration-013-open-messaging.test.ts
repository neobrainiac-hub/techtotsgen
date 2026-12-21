import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

test('static migration 013 checks: direct messages open to all members without follower gating', () => {
  const migration013Path = path.join(
    REPO_ROOT,
    'supabase/migrations/013_open_direct_messages_to_all_members.sql',
  );
  assert.equal(fs.existsSync(migration013Path), true, 'Migration 013 file must exist');

  const sql = fs.readFileSync(migration013Path, 'utf8');
  const sqlNoComments = sql.replace(/--.*$/gm, '');

  // 1. Forbidden unsafe constructs
  assert.equal(
    /\bdrop\b[\s\S]{0,80}\bcascade\b/i.test(sqlNoComments),
    false,
    'Migration 013 must not use DROP ... CASCADE',
  );
  assert.equal(
    /\bgrant\s+all\b/i.test(sqlNoComments),
    false,
    'Migration 013 must not grant ALL privileges',
  );

  // 2. Every SECURITY DEFINER function declares explicit safe search_path
  const secDefBlocks = sqlNoComments.split(/security\s+definer/gi);
  assert.equal(secDefBlocks.length - 1, 2, 'Expected exactly 2 SECURITY DEFINER functions in Migration 013');
  for (let i = 1; i < secDefBlocks.length; i += 1) {
    assert.match(
      secDefBlocks[i].slice(0, 120),
      /set\s+search_path\s*=\s*pg_catalog,\s*public\b/i,
      `SECURITY DEFINER function #${i} in Migration 013 must set search_path = pg_catalog, public`,
    );
  }

  // 3. DM initiation no longer requires a follower relationship
  const dmRpc = sqlNoComments.match(
    /create\s+or\s+replace\s+function\s+public\.start_dm_conversation[\s\S]*?\$\$;/i,
  );
  assert.ok(dmRpc, 'Migration 013 must redefine public.start_dm_conversation');
  assert.equal(
    /public\.follows/i.test(dmRpc[0]),
    false,
    'start_dm_conversation must not gate direct messages on follower relationships',
  );
  assert.equal(
    /mutual/i.test(dmRpc[0]),
    false,
    'start_dm_conversation must not enforce a mutual-follower requirement',
  );
  assert.match(
    dmRpc[0],
    /dm_permission\s*=\s*'none'/i,
    'start_dm_conversation must still honour the pause-incoming-DMs opt-out',
  );
  assert.match(
    dmRpc[0],
    /user_blocks/i,
    'start_dm_conversation must still honour bidirectional blocks',
  );

  // 4. Minors may choose "everyone"
  assert.equal(
    /does\s+not\s+permit\s+direct\s+messages\s+from\s+everyone/i.test(sqlNoComments),
    false,
    'guard_user_preferences must not block dm_permission = everyone for minors',
  );

  // 5. Profiles no longer force minor DM preferences back to followers
  assert.match(
    sqlNoComments,
    /drop\s+trigger\s+if\s+exists\s+trg_sync_minor_user_preferences\s+on\s+public\.profiles/i,
  );
  assert.match(sqlNoComments, /drop\s+function\s+if\s+exists\s+public\.sync_minor_user_preferences\(\)/i);

  // 6. Open-by-default permission for new and existing members
  assert.match(
    sqlNoComments,
    /alter\s+table\s+public\.user_preferences\s+alter\s+column\s+dm_permission\s+set\s+default\s+'everyone'/i,
  );
  assert.match(
    sqlNoComments,
    /update\s+public\.user_preferences[\s\S]*set\s+dm_permission\s*=\s*'everyone'[\s\S]*where\s+dm_permission\s*=\s*'followers'/i,
  );
});
