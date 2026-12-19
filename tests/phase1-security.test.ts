import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  toggleJoinCommunity,
  updateCommunitySettings,
} from '../src/services/communitiesService.ts';
import {
  submitArtifactSchema,
  submitProjectBuild,
} from '../src/services/projectsService.ts';
import {
  sanitizeExternalHttpUrl,
  sanitizeMediaUrl,
} from '../src/services/socialService.ts';
import { publishVideo } from '../src/services/watchService.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

test('URL sanitizer rejects unsafe schemes, control chars, protocol-relative URLs, and traversal', () => {
  const unsafeUrls = [
    'javascript:alert(1)',
    '  JaVaScRiPt:alert(document.cookie)',
    'java\tscript:alert(1)',
    'java\nscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'data:image/svg+xml,<svg onload=alert(1)>',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    '//evil.example.com/payload.js',
    'https://',
    'not-a-url',
    '',
    '   ',
    '/assets/../../secret.txt',
    '/src/assets/..\\evil.js',
  ];

  for (const url of unsafeUrls) {
    assert.equal(sanitizeExternalHttpUrl(url), null, `Expected external URL to be rejected: ${url}`);
    assert.equal(sanitizeMediaUrl(url), null, `Expected media URL to be rejected: ${url}`);
  }

  assert.equal(
    sanitizeExternalHttpUrl('  https://github.com/techtotsgen/rover-v2-firmware  '),
    'https://github.com/techtotsgen/rover-v2-firmware',
  );
  assert.equal(
    sanitizeMediaUrl('  /src/assets/images/nigerian_watch_coding_1797094461972.jpg  '),
    '/src/assets/images/nigerian_watch_coding_1797094461972.jpg',
  );
  assert.equal(
    sanitizeExternalHttpUrl('https://github.com/techtotsgen/rover-v2-firmware'),
    'https://github.com/techtotsgen/rover-v2-firmware',
  );
  assert.equal(
    sanitizeExternalHttpUrl('http://localhost:54321/storage/v1/object/public/a.zip'),
    'http://localhost:54321/storage/v1/object/public/a.zip',
  );
  assert.equal(
    sanitizeMediaUrl('/src/assets/images/nigerian_watch_coding_1797094461972.jpg'),
    '/src/assets/images/nigerian_watch_coding_1797094461972.jpg',
  );
  assert.equal(
    sanitizeExternalHttpUrl('/src/assets/images/nigerian_watch_coding_1797094461972.jpg'),
    null,
  );
});

test('projectsService rejects unsafe artifact URLs and normalizes valid trimmed URLs', async () => {
  const badUrls = [
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox("xss")',
    '//attacker.example/exploit',
  ];

  for (const artifactUrl of badUrls) {
    const parsed = submitArtifactSchema.safeParse({
      artifactUrl,
      notes: 'Attempted unsafe submission',
    });
    assert.equal(parsed.success, false, `Schema must reject ${artifactUrl}`);

    await assert.rejects(
      () =>
        submitProjectBuild({
          projectId: 'preview-project-rover-v2',
          submittedBy: 'preview-jordan',
          submitterSummary: {
            id: 'preview-jordan',
            displayName: 'Jordan Cole',
            username: 'jordan_builds',
            avatarUrl: null,
            primaryRole: 'learner',
          },
          artifactUrl,
          notes: 'Attempted unsafe submission',
        }),
      /Artifact URL must be a valid https:\/\/ or http:\/\/ link\./,
    );
  }

  const valid = await submitProjectBuild({
    projectId: 'preview-project-rover-v2',
    submittedBy: 'preview-jordan',
    submitterSummary: {
      id: 'preview-jordan',
      displayName: 'Jordan Cole',
      username: 'jordan_builds',
      avatarUrl: null,
      primaryRole: 'learner',
    },
    artifactUrl: '  https://github.com/techtotsgen/rover-v2-firmware  ',
    notes: 'Clean release',
  });
  assert.equal(valid.artifactUrl, 'https://github.com/techtotsgen/rover-v2-firmware');
  assert.equal(valid.status, 'submitted');
});

test('watchService publishVideo rejects unsafe videoUrl and thumbnailUrl before database write', async () => {
  await assert.rejects(
    () =>
      publishVideo({
        creatorId: 'user-1',
        title: 'XSS Video Attempt',
        description: 'Testing URL guard',
        category: 'coding',
        videoUrl: 'javascript:alert(1)',
        thumbnailUrl: null,
      }),
    /Video URL must use https:\/\/, http:\/\/, or an approved media path\./,
  );

  await assert.rejects(
    () =>
      publishVideo({
        creatorId: 'user-1',
        title: 'Blank Video Attempt',
        description: 'Testing blank URL guard',
        category: 'coding',
        videoUrl: '   ',
        thumbnailUrl: null,
      }),
    /Video URL must use https:\/\/, http:\/\/, or an approved media path\./,
  );

  await assert.rejects(
    () =>
      publishVideo({
        creatorId: 'user-1',
        title: 'XSS Thumbnail Attempt',
        description: 'Testing thumbnail URL guard',
        category: 'coding',
        videoUrl: 'https://cdn.example.com/lesson.mp4',
        thumbnailUrl: 'data:text/html,<script>alert(1)</script>',
      }),
    /Thumbnail URL must use https:\/\/, http:\/\/, or an approved media path\./,
  );
});

test('communitiesService blocks banned member rejoin attempt at service layer', async () => {
  await assert.rejects(
    () => toggleJoinCommunity('comm-123', 'user-123', 'banned'),
    /banned/i,
  );
});

test('communitiesService blocks non-owner from submitting owner-only settings', async () => {
  await assert.rejects(
    () => updateCommunitySettings('comm-123', { isPrivate: true }, 'moderator'),
    /Only the community owner can change community privacy or identity settings\./,
  );
  await assert.doesNotReject(() =>
    updateCommunitySettings('comm-123', { youthSafeOnly: true, requirePostApproval: true }, 'moderator'),
  );
  await assert.doesNotReject(() =>
    updateCommunitySettings('comm-123', { isPrivate: true }, 'owner'),
  );
});

test('CommunityManagementPage and MessagesGroupPage align UI with Phase 1 ownership & group boundaries', () => {
  const commMgmtPath = path.join(
    REPO_ROOT,
    'src/modules/communities/pages/CommunityManagementPage.tsx',
  );
  const commMgmtSrc = fs.readFileSync(commMgmtPath, 'utf8');
  assert.match(commMgmtSrc, /if\s*\(\s*!isOwner\s*&&\s*!isModeratorAllowed\s*\)/);
  assert.match(commMgmtSrc, /disabled=\{!isOwner\}/);
  assert.match(commMgmtSrc, /Privacy,\s*slug,\s*name,\s*description,\s*category,\s*and\s*cover\s*settings/i);

  const msgGroupPath = path.join(
    REPO_ROOT,
    'src/modules/messages/pages/MessagesGroupPage.tsx',
  );
  const msgGroupSrc = fs.readFileSync(msgGroupPath, 'utf8');
  assert.match(msgGroupSrc, /conversation\.type\s*!==\s*'group'\s*\|\|\s*!isGroupAdmin/);
  assert.match(msgGroupSrc, /c\.type\s*===\s*'group'/);
});

test('frontend codebase contains no service_role credentials', () => {
  const srcDir = path.join(REPO_ROOT, 'src');
  const stack = [srcDir];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
        const content = fs.readFileSync(fullPath, 'utf8');
        assert.equal(
          /service_role|SUPABASE_SERVICE_ROLE_KEY/i.test(content),
          false,
          `Unexpected service_role reference in ${fullPath}`,
        );
      }
    }
  }
});

test('static migration 008 checks: HMAC-SHA256, fail-closed context, DM decline & metadata guards, owner-only community settings, hand_raised protection, URL normalization, and safeguards', () => {
  const migration008Path = path.join(
    REPO_ROOT,
    'supabase/migrations/008_security_critical_containment.sql',
  );
  assert.equal(fs.existsSync(migration008Path), true, 'Migration 008 file must exist');
  const sql = fs.readFileSync(migration008Path, 'utf8');
  const sqlNoComments = sql.replace(/--.*$/gm, '');

  // Safeguards: no DROP ... CASCADE, no silent exception swallowing, no MD5
  assert.equal(
    /\bdrop\b[\s\S]{0,80}\bcascade\b/i.test(sqlNoComments),
    false,
    'Migration 008 must not use DROP ... CASCADE',
  );
  assert.equal(
    /when\s+others\s+then\s+null/i.test(sqlNoComments),
    false,
    'Migration 008 must not silently swallow constraint or security errors',
  );
  assert.equal(
    /\bmd5\s*\(/i.test(sqlNoComments),
    false,
    'Migration 008 must not use MD5 for secrets or trusted RPC proofs',
  );
  assert.equal(
    /current_user\s+in\s*\(/i.test(sqlNoComments),
    false,
    'SECURITY DEFINER trigger guards must not rely on current_user inside SECURITY DEFINER execution',
  );

  // 1. Fail-closed admin context & private schema isolation
  assert.match(sqlNoComments, /create\s+schema\s+if\s+not\s+exists\s+private/i);
  assert.match(sqlNoComments, /revoke\s+all\s+on\s+schema\s+private\s+from\s+public,\s*anon,\s*authenticated/i);
  assert.match(sqlNoComments, /create\s+or\s+replace\s+function\s+private\.is_service_or_admin_context\s*\(\)/i);
  assert.match(sqlNoComments, /if\s+v_jwt_role\s*<>\s*''\s*then\s+return\s+false;\s*end\s+if;/i);
  assert.match(sqlNoComments, /v_claims_raw\s+is\s+not\s+null/i);
  assert.match(sqlNoComments, /v_local_role\s+not\s+in\s*\(\s*''\s*,\s*'none'\s*,\s*'service_role'/i);

  // 2. HMAC-SHA256 trusted RPC proof & 256-bit CSPRNG secret
  assert.match(sqlNoComments, /gen_random_bytes\s*\(\s*32\s*\)/i);
  assert.match(sqlNoComments, /hmac\s*\([\s\S]*'sha256'\s*\)/i);
  assert.match(sqlNoComments, /pg_catalog\.txid_current\(\)::text/i);
  assert.match(sqlNoComments, /auth\.uid\(\)::text/i);
  assert.match(sqlNoComments, /create\s+or\s+replace\s+function\s+private\.is_trusted_internal_rpc\s*\(/i);
  assert.equal(/techtotsgen\.internal_rpc/i.test(sqlNoComments), false);

  // 3. Every SECURITY DEFINER function sets explicit safe search_path starting with pg_catalog, public
  const secDefBlocks = sqlNoComments.split(/security\s+definer/gi);
  assert.ok(secDefBlocks.length > 1, 'Expected SECURITY DEFINER functions in migration 008');
  for (let i = 1; i < secDefBlocks.length; i += 1) {
    const headerWindow = secDefBlocks[i].slice(0, 140);
    assert.match(
      headerWindow,
      /set\s+search_path\s*=\s*pg_catalog,\s*public(?:\s*,\s*extensions)?\b/i,
      `SECURITY DEFINER function #${i} must declare safe search_path starting with pg_catalog, public`,
    );
  }

  // 4. Arbitrary-user role-probing RPC exposure removed
  assert.match(sqlNoComments, /create\s+or\s+replace\s+function\s+public\.is_conversation_admin\s*\(\s*conv_id\s+uuid\s*\)/i);
  assert.match(sqlNoComments, /create\s+or\s+replace\s+function\s+public\.is_community_owner\s*\(\s*comm_id\s+uuid\s*\)/i);
  assert.match(sqlNoComments, /create\s+or\s+replace\s+function\s+public\.is_community_mod_or_owner\s*\(\s*comm_id\s+uuid\s*\)/i);
  assert.match(sqlNoComments, /drop\s+function\s+if\s+exists\s+public\.is_conversation_admin\s*\(\s*uuid,\s*uuid\s*\)/i);
  assert.match(sqlNoComments, /drop\s+function\s+if\s+exists\s+public\.is_community_owner\s*\(\s*uuid,\s*uuid\s*\)/i);
  assert.match(sqlNoComments, /drop\s+function\s+if\s+exists\s+public\.is_community_mod_or_owner\s*\(\s*uuid,\s*uuid\s*\)/i);
  assert.match(sqlNoComments, /uid\s*=\s*auth\.uid\(\)/i);

  // 5. posts_select_visible wraps visibility + mod branches in outer parens before user_blocks
  assert.match(sqlNoComments, /create\s+policy\s+"posts_select_visible"\s+on\s+public\.posts/i);
  assert.match(
    sqlNoComments,
    /for\s+select\s+using\s*\(\s*\([\s\S]*moderation_status\s*=\s*'approved'[\s\S]*role\s+in\s*\('owner',\s*'moderator'\)[\s\S]*\)\s*and\s+not\s+exists\s*\(\s*select\s+1\s+from\s+public\.user_blocks/i,
  );

  // 6. games & achievements have RLS enabled and client write privileges revoked
  assert.match(sqlNoComments, /alter\s+table\s+public\.games\s+enable\s+row\s+level\s+security/i);
  assert.match(sqlNoComments, /alter\s+table\s+public\.achievements\s+enable\s+row\s+level\s+security/i);
  assert.match(sqlNoComments, /revoke\s+insert,\s*update,\s*delete\s+on\s+public\.games\s+from\s+anon,\s*authenticated/i);
  assert.match(sqlNoComments, /revoke\s+insert,\s*update,\s*delete\s+on\s+public\.achievements\s+from\s+anon,\s*authenticated/i);

  // 7. conversations & conversation_participants: group-only metadata lock, DM decline bypass fix, advisory lock
  assert.match(sqlNoComments, /create\s+policy\s+"conversations_insert_own"\s+on\s+public\.conversations[\s\S]*type\s*=\s*'group'/i);
  assert.match(sqlNoComments, /create\s+policy\s+"conversations_update_admin"\s+on\s+public\.conversations[\s\S]*type\s*=\s*'group'/i);
  assert.match(sqlNoComments, /Group-only\s+metadata\s+cannot\s+be\s+modified\s+on\s+direct\s+conversations/i);
  assert.match(sqlNoComments, /v_peer_status\s*=\s*'declined'/i);
  assert.match(sqlNoComments, /This\s+member\s+declined\s+your\s+direct\s+message\s+request/i);
  assert.match(sqlNoComments, /pg_catalog\.pg_advisory_xact_lock/i);
  assert.match(sqlNoComments, /Accept\s+the\s+conversation\s+invitation\s+before\s+sending\s+messages/i);
  assert.match(sqlNoComments, /create\s+or\s+replace\s+function\s+public\.respond_to_conversation_invite/i);
  assert.match(sqlNoComments, /Cannot\s+accept\s+a\s+conversation\s+invitation\s+with\s+a\s+blocked\s+account/i);
  assert.match(sqlNoComments, /create\s+policy\s+"cp_insert_safeguard"\s+on\s+public\.conversation_participants/i);
  assert.match(sqlNoComments, /create\s+trigger\s+trg_guard_conversation_participant_write/i);
  assert.match(sqlNoComments, /Direct\s+modification\s+of\s+conversation\s+role\s+is\s+not\s+permitted/i);
  assert.match(
    sqlNoComments,
    /pg_catalog\.to_jsonb\(new\)\s*-\s*array\['is_muted',\s*'last_read_at'\]/i,
  );
  assert.match(sqlNoComments, /grant\s+execute\s+on\s+function\s+public\.is_project_member\(uuid,\s*uuid\)\s+to\s+anon,\s*authenticated/i);

  // 8. community_memberships & communities: owner-only privacy/slug/identity, moderator boundary, ban preservation
  assert.match(sqlNoComments, /create\s+trigger\s+trg_guard_community_update/i);
  assert.match(sqlNoComments, /not\s+public\.is_community_mod_or_owner\(old\.id\)/i);
  assert.match(sqlNoComments, /not\s+public\.is_community_owner\(old\.id\)/i);
  assert.match(sqlNoComments, /new\.is_private\s+is\s+distinct\s+from\s+old\.is_private/i);
  assert.match(sqlNoComments, /new\.slug\s+is\s+distinct\s+from\s+old\.slug/i);
  assert.match(
    sqlNoComments,
    /pg_catalog\.to_jsonb\(new\)\s*-\s*array\['youth_safe_only',\s*'require_post_approval'\]/i,
  );
  assert.match(sqlNoComments, /create\s+or\s+replace\s+function\s+public\.handle_new_community/i);
  assert.match(sqlNoComments, /create\s+or\s+replace\s+function\s+public\.join_community/i);
  assert.match(sqlNoComments, /create\s+trigger\s+trg_guard_community_membership_write[\s\S]*before\s+insert\s+or\s+update\s+or\s+delete\s+on\s+public\.community_memberships/i);
  assert.match(sqlNoComments, /Banned\s+community\s+membership\s+records\s+cannot\s+be\s+deleted/i);
  assert.match(sqlNoComments, /Only\s+the\s+community\s+owner\s+can\s+assign\s+or\s+revoke\s+moderator\s+roles/i);

  // 9. live_session_participants role, reminder_set & hand_raised participant-owned lockdown
  assert.match(sqlNoComments, /create\s+policy\s+"live_participants_insert_own"\s+on\s+public\.live_session_participants/i);
  assert.match(sqlNoComments, /create\s+policy\s+"live_participants_update_own"\s+on\s+public\.live_session_participants/i);
  assert.match(sqlNoComments, /role\s+in\s*\('participant',\s*'moderator'\)\s+and\s+not\s+exists/i);
  assert.match(sqlNoComments, /Session\s+hosts\s+must\s+enroll\s+with\s+the\s+host\s+role/i);
  assert.match(sqlNoComments, /Session\s+hosts\s+must\s+retain\s+the\s+host\s+role/i);
  assert.match(sqlNoComments, /create\s+trigger\s+trg_guard_live_participant_role/i);
  assert.match(sqlNoComments, /new\.joined_at\s+is\s+distinct\s+from\s+old\.joined_at/i);
  assert.match(sqlNoComments, /new\.hand_raised\s+is\s+distinct\s+from\s+old\.hand_raised/i);
  assert.match(
    sqlNoComments,
    /pg_catalog\.to_jsonb\(new\)\s*-\s*array\['reminder_set',\s*'hand_raised',\s*'role'\]/i,
  );

  // 10. project_submissions & videos URL normalization, field allowlist, constraints (without modifying existing data)
  assert.match(sqlNoComments, /create\s+policy\s+"project_submissions_insert_member"\s+on\s+public\.project_submissions/i);
  assert.match(sqlNoComments, /create\s+policy\s+"project_submissions_update_lead"\s+on\s+public\.project_submissions/i);
  assert.match(sqlNoComments, /create\s+trigger\s+trg_guard_project_submission/i);
  assert.match(
    sqlNoComments,
    /pg_catalog\.to_jsonb\(new\)\s*-\s*array\['artifact_url',\s*'notes'\]/i,
  );
  assert.match(sqlNoComments, /new\.artifact_url\s*:=\s*pg_catalog\.btrim\(new\.artifact_url\)/i);
  assert.match(sqlNoComments, /create\s+trigger\s+trg_guard_video_media_urls/i);
  assert.match(sqlNoComments, /new\.video_url\s*:=\s*pg_catalog\.btrim\(new\.video_url\)/i);
  assert.match(sqlNoComments, /new\.thumbnail_url\s*:=\s*pg_catalog\.btrim\(new\.thumbnail_url\)/i);
  assert.match(sqlNoComments, /add\s+constraint\s+chk_videos_video_url/i);
  assert.match(sqlNoComments, /add\s+constraint\s+chk_videos_thumbnail_url/i);
  assert.equal(
    /\bupdate\s+public\.(?:project_submissions|videos)\b/i.test(sqlNoComments),
    false,
    'Migration 008 must not automatically modify existing project_submissions or videos data',
  );

  // 11. Runtime PostgreSQL test suite & staging docs exist with rollback-only safety and all review checks
  const runtimeSqlPath = path.join(REPO_ROOT, 'tests/phase1-rls-runtime.sql');
  const prereqsSqlPath = path.join(REPO_ROOT, 'tests/local-pg-prereqs.sql');
  const stagingDocPath = path.join(REPO_ROOT, 'docs/phase1-staging-verification.md');
  assert.equal(fs.existsSync(runtimeSqlPath), true, 'PostgreSQL runtime test harness must exist');
  assert.equal(fs.existsSync(prereqsSqlPath), true, 'Local Postgres prereqs script must exist');
  assert.equal(fs.existsSync(stagingDocPath), true, 'Staging verification guide must exist');

  const runtimeSql = fs.readFileSync(runtimeSqlPath, 'utf8').replace(/--.*$/gm, '');
  assert.match(runtimeSql, /^\s*begin\s*;/i, 'Runtime SQL suite must start a transaction');
  assert.match(runtimeSql, /\brollback\s*;\s*$/i, 'Runtime SQL suite must end with ROLLBACK');
  assert.equal(/\bcommit\s*;/i.test(runtimeSql), false, 'Runtime SQL suite must never COMMIT');
  assert.match(runtimeSql, /private\.internal_guard_secrets/i);
  assert.match(runtimeSql, /is_service_or_admin_context\(\)/i);
  assert.match(runtimeSql, /custom_admin/i);
  assert.match(runtimeSql, /not-valid-json/i);
  assert.match(runtimeSql, /Hijacked DM Title/i);
  assert.match(runtimeSql, /Second attempt after decline/i);
  assert.match(runtimeSql, /hijacked-slug/i);
  assert.match(runtimeSql, /Host Alice downgraded herself to participant/i);
  assert.match(runtimeSql, /Moderator Bob escalated self to host/i);
  assert.match(runtimeSql, /hand_raised\s*=\s*false/i);
  assert.match(runtimeSql, /last_read_at\s*=\s*now\(\)/i);
  assert.match(runtimeSql, /set\s+local\s+role\s+anon/i);
  assert.match(runtimeSql, /trimmed\.zip/i);
  assert.match(runtimeSql, /v2\.mp4/i);
  assert.match(runtimeSql, /javascript:alert\(1\)/i);
});
