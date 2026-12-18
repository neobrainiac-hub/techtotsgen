import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

function extractPolicyBody(sql: string, policyName: string, tableName: string): string {
  const escapedPolicy = policyName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const escapedTable = tableName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(
    `create\\s+policy\\s+"${escapedPolicy}"\\s+on\\s+${escapedTable}[\\s\\S]*?;`,
    'i',
  );
  const match = sql.match(re);
  assert.ok(match, `Expected policy "${policyName}" on ${tableName} in Migration 011`);
  return match[0];
}

test('static migration 011 checks: safe SECURITY DEFINER helpers, cycle removal, block enforcement, and least-privilege grants', () => {
  const migration011Path = path.join(
    REPO_ROOT,
    'supabase/migrations/011_permissions_rls_cycle_and_block_fix.sql',
  );
  assert.equal(fs.existsSync(migration011Path), true, 'Migration 011 file must exist');

  const sql = fs.readFileSync(migration011Path, 'utf8');
  const sqlNoComments = sql.replace(/--.*$/gm, '');

  // 1. Forbidden unsafe constructs
  assert.equal(
    /\bdrop\b[\s\S]{0,80}\bcascade\b/i.test(sqlNoComments),
    false,
    'Migration 011 must not use DROP ... CASCADE',
  );
  assert.equal(
    /when\s+others\s+then\s+null/i.test(sqlNoComments),
    false,
    'Migration 011 must not silently swallow exceptions',
  );
  assert.equal(
    /current_user\s+in\s*\(/i.test(sqlNoComments),
    false,
    'Migration 011 must not rely on current_user inside SECURITY DEFINER execution',
  );
  assert.equal(
    /\bmd5\s*\(/i.test(sqlNoComments),
    false,
    'Migration 011 must not use MD5',
  );
  assert.equal(
    /\bgrant\s+all\b/i.test(sqlNoComments),
    false,
    'Migration 011 must not grant ALL privileges on any table or function',
  );

  // 2. Every SECURITY DEFINER function declares explicit safe search_path
  const secDefBlocks = sqlNoComments.split(/security\s+definer/gi);
  assert.equal(secDefBlocks.length - 1, 3, 'Expected exactly 3 SECURITY DEFINER helpers in Migration 011');
  for (let i = 1; i < secDefBlocks.length; i += 1) {
    const headerWindow = secDefBlocks[i].slice(0, 120);
    assert.match(
      headerWindow,
      /set\s+search_path\s*=\s*pg_catalog,\s*public\b/i,
      `SECURITY DEFINER function #${i} in Migration 011 must set search_path = pg_catalog, public`,
    );
  }

  // 3. Helper signatures & caller-bound identity
  assert.match(
    sqlNoComments,
    /create\s+or\s+replace\s+function\s+public\.is_blocked_with\s*\(\s*p_other_uid\s+uuid\s*\)[\s\S]*private\.are_users_blocked\s*\(\s*auth\.uid\(\)\s*,\s*p_other_uid\s*\)/i,
  );
  assert.match(
    sqlNoComments,
    /revoke\s+all\s+on\s+function\s+public\.is_blocked_with\(uuid\)\s+from\s+public/i,
  );
  assert.match(
    sqlNoComments,
    /grant\s+execute\s+on\s+function\s+public\.is_blocked_with\(uuid\)\s+to\s+anon,\s*authenticated/i,
  );

  assert.match(
    sqlNoComments,
    /create\s+or\s+replace\s+function\s+public\.is_public_community\s*\(\s*p_community_id\s+uuid\s*\)/i,
  );
  assert.match(
    sqlNoComments,
    /revoke\s+all\s+on\s+function\s+public\.is_public_community\(uuid\)\s+from\s+public/i,
  );
  assert.match(
    sqlNoComments,
    /grant\s+execute\s+on\s+function\s+public\.is_public_community\(uuid\)\s+to\s+anon,\s*authenticated/i,
  );

  assert.match(
    sqlNoComments,
    /create\s+or\s+replace\s+function\s+public\.can_view_community\s*\(\s*p_community_id\s+uuid\s*\)/i,
  );
  assert.match(
    sqlNoComments,
    /revoke\s+all\s+on\s+function\s+public\.can_view_community\(uuid\)\s+from\s+public/i,
  );
  assert.match(
    sqlNoComments,
    /grant\s+execute\s+on\s+function\s+public\.can_view_community\(uuid\)\s+to\s+anon,\s*authenticated/i,
  );

  // 4. Replaced RLS policies must eliminate cycles and direct user_blocks subqueries
  const communitiesPolicy = extractPolicyBody(sqlNoComments, 'communities_select_visible', 'public.communities');
  assert.equal(/public\.community_memberships/i.test(communitiesPolicy), false);
  assert.match(communitiesPolicy, /public\.is_active_community_member\s*\(\s*id\s*\)/i);

  const membershipsPolicy = extractPolicyBody(
    sqlNoComments,
    'community_memberships_select',
    'public.community_memberships',
  );
  assert.equal(/public\.communities/i.test(membershipsPolicy), false);
  assert.match(membershipsPolicy, /public\.is_public_community\s*\(\s*community_id\s*\)/i);
  assert.match(membershipsPolicy, /public\.is_active_community_member\s*\(\s*community_id\s*\)/i);

  const discussionsPolicy = extractPolicyBody(
    sqlNoComments,
    'discussions_select_visible',
    'public.community_discussions',
  );
  assert.equal(/public\.communities/i.test(discussionsPolicy), false);
  assert.equal(/public\.community_memberships/i.test(discussionsPolicy), false);
  assert.match(discussionsPolicy, /public\.can_view_community\s*\(\s*community_id\s*\)/i);
  assert.match(discussionsPolicy, /not\s+public\.is_blocked_with\s*\(\s*author_id\s*\)/i);

  const postsPolicy = extractPolicyBody(sqlNoComments, 'posts_select_visible', 'public.posts');
  assert.equal(/public\.communities/i.test(postsPolicy), false);
  assert.equal(/public\.user_blocks/i.test(postsPolicy), false);
  assert.match(postsPolicy, /public\.can_view_community\s*\(\s*community_id\s*\)/i);
  assert.match(postsPolicy, /not\s+public\.is_blocked_with\s*\(\s*author_id\s*\)/i);

  const commentsPolicy = extractPolicyBody(sqlNoComments, 'comments_select_visible', 'public.comments');
  assert.equal(/public\.user_blocks/i.test(commentsPolicy), false);
  assert.match(commentsPolicy, /not\s+public\.is_blocked_with\s*\(\s*author_id\s*\)/i);

  const msgSelectPolicy = extractPolicyBody(sqlNoComments, 'messages_select_participant', 'public.messages');
  assert.equal(/public\.user_blocks/i.test(msgSelectPolicy), false);
  assert.match(msgSelectPolicy, /not\s+public\.is_blocked_with\s*\(\s*sender_id\s*\)/i);
  assert.match(msgSelectPolicy, /public\.is_blocked_with\s*\(\s*cp_peer\.user_id\s*\)/i);

  const msgInsertPolicy = extractPolicyBody(sqlNoComments, 'messages_insert_participant', 'public.messages');
  assert.equal(/public\.user_blocks/i.test(msgInsertPolicy), false);
  assert.match(msgInsertPolicy, /not\s+public\.is_blocked_with\s*\(\s*cp_peer\.user_id\s*\)/i);

  // 5. Global reset & least-privilege grants across all 44 public tables
  assert.match(sqlNoComments, /grant\s+usage\s+on\s+schema\s+public\s+to\s+anon,\s*authenticated/i);
  assert.match(sqlNoComments, /revoke\s+all\s+on\s+all\s+tables\s+in\s+schema\s+public\s+from\s+anon,\s*authenticated/i);

  // Profiles must remain column-scoped for SELECT and allow authenticated INSERT/UPDATE
  assert.equal(
    /grant\s+select\s+on\s+public\.profiles\b/i.test(sqlNoComments),
    false,
    'Migration 011 must never grant table-level SELECT on public.profiles',
  );
  const profilesSelectGrant = sqlNoComments.match(
    /grant\s+select\s*\(([\s\S]*?)\)\s*on\s+public\.profiles\s+to\s+anon,\s*authenticated\s*;/i,
  );
  assert.ok(profilesSelectGrant, 'Migration 011 must preserve column-level SELECT on public.profiles');
  for (const sensitiveCol of ['date_of_birth', 'first_name', 'last_name', 'is_minor', 'status']) {
    assert.equal(
      new RegExp(`\\b${sensitiveCol}\\b`, 'i').test(profilesSelectGrant[1]),
      false,
      `Column-level profiles SELECT must exclude sensitive column ${sensitiveCol}`,
    );
  }
  assert.match(sqlNoComments, /grant\s+insert,\s*update\s+on\s+public\.profiles\s+to\s+authenticated/i);

  // Check every GRANT statement targeting anon or authenticated
  const grantStatements = sqlNoComments.match(/grant\s+[\s\S]*?;/gi) ?? [];
  const tableGrantsForAnon = new Set<string>();
  const tablePrivilegesForAuth = new Map<string, Set<string>>();

  const all44Tables = [
    'profiles',
    'user_preferences',
    'interests',
    'user_interests',
    'follows',
    'user_blocks',
    'communities',
    'community_memberships',
    'posts',
    'community_discussions',
    'comments',
    'reactions',
    'saved_items',
    'conversations',
    'conversation_participants',
    'messages',
    'notifications',
    'videos',
    'playlists',
    'playlist_items',
    'live_sessions',
    'live_session_participants',
    'live_session_messages',
    'events',
    'event_registrations',
    'games',
    'game_scores',
    'achievements',
    'user_achievements',
    'arcade_lobbies',
    'arcade_lobby_players',
    'projects',
    'project_memberships',
    'project_milestones',
    'project_submissions',
    'bible_reading_plans',
    'user_reading_progress',
    'bible_bookmarks',
    'bible_notes',
    'bible_history',
    'resources',
    'reports',
    'moderation_actions',
    'support_tickets',
  ];

  for (const stmt of grantStatements) {
    if (/grant\s+(?:usage|execute)\b/i.test(stmt)) continue;
    const match = stmt.match(
      /grant\s+([a-z,\s]+?)(?:\s*\([^)]+\))?\s+on\s+([\s\S]+?)\s+to\s+(anon(?:\s*,\s*authenticated)?|authenticated)\s*;/i,
    );
    assert.ok(match, `Unrecognized GRANT statement format: ${stmt}`);
    const privs = match[1]
      .split(',')
      .map((p) => p.trim().toLowerCase())
      .filter(Boolean);
    const tables = match[2]
      .split(',')
      .map((t) => t.trim().replace(/^public\./i, '').toLowerCase())
      .filter(Boolean);
    const targets = match[3]
      .split(',')
      .map((r) => r.trim().toLowerCase());

    for (const tbl of tables) {
      if (targets.includes('anon')) {
        assert.deepEqual(privs, ['select'], `anon must only receive SELECT privileges (found ${privs.join(',')} on ${tbl})`);
        tableGrantsForAnon.add(tbl);
      }
      if (targets.includes('authenticated')) {
        const set = tablePrivilegesForAuth.get(tbl) ?? new Set<string>();
        for (const p of privs) set.add(p);
        tablePrivilegesForAuth.set(tbl, set);
      }
    }
  }

  // Every single one of the 44 tables must have explicit grants for authenticated
  for (const tbl of all44Tables) {
    assert.ok(tablePrivilegesForAuth.has(tbl), `Table ${tbl} is missing explicit authenticated grants in Migration 011`);
  }
  assert.equal(tablePrivilegesForAuth.size, 44, 'Expected grants covering exact 44 public tables');

  // Zero anon access on private / membership / transactional tables
  const privateTables = [
    'community_memberships',
    'user_preferences',
    'user_interests',
    'user_blocks',
    'saved_items',
    'conversations',
    'conversation_participants',
    'messages',
    'notifications',
    'event_registrations',
    'user_reading_progress',
    'bible_bookmarks',
    'bible_notes',
    'bible_history',
    'reports',
    'moderation_actions',
    'support_tickets',
  ];
  for (const privTable of privateTables) {
    assert.equal(
      tableGrantsForAnon.has(privTable),
      false,
      `Private table ${privTable} must NOT be granted to anon`,
    );
  }

  // Read-only catalogs must have SELECT only for authenticated
  for (const catalog of ['interests', 'games', 'achievements', 'bible_reading_plans']) {
    assert.deepEqual(
      Array.from(tablePrivilegesForAuth.get(catalog) ?? []),
      ['select'],
      `Catalog table ${catalog} must remain SELECT-only`,
    );
  }

  // RPC-only or append-only guards
  assert.deepEqual(
    Array.from(tablePrivilegesForAuth.get('event_registrations') ?? []),
    ['select'],
    'event_registrations must be SELECT-only for authenticated (writes via RPC only)',
  );
  assert.deepEqual(
    Array.from(tablePrivilegesForAuth.get('reports') ?? []).sort(),
    ['insert', 'select'],
    'reports must not allow direct UPDATE/DELETE from authenticated',
  );
  assert.deepEqual(
    Array.from(tablePrivilegesForAuth.get('moderation_actions') ?? []).sort(),
    ['insert', 'select'],
    'moderation_actions must not allow UPDATE/DELETE from authenticated',
  );
});

test('profileService schema alignment: no legacy reactions.post_id or resources.author_name queries remain', () => {
  const profileSvc = fs.readFileSync(path.join(REPO_ROOT, 'src/services/profileService.ts'), 'utf8');
  assert.equal(/\bpost_id\b/.test(profileSvc), false, 'profileService must not query legacy reactions.post_id');
  assert.equal(/\bauthor_name\b/.test(profileSvc), false, 'profileService must not query legacy resources.author_name');
  assert.match(profileSvc, /\.from\('reactions'\)[\s\S]*\.eq\('target_type',\s*'post'\)/);
  assert.match(profileSvc, /\.from\('resources'\)[\s\S]*author_label/);
});
