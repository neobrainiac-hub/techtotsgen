import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { PRESET_AVATARS } from '../src/services/onboardingService.ts';
import { sanitizeAvatarUrl } from '../src/services/profileService.ts';
import { sanitizeMediaUrl } from '../src/services/socialService.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

test('sanitizeAvatarUrl preserves official preset SVG avatars while blocking untrusted SVG and script URLs', () => {
  for (const preset of PRESET_AVATARS) {
    assert.equal(
      sanitizeAvatarUrl(preset.url),
      preset.url,
      `Expected official preset avatar ${preset.id} to be preserved`,
    );
  }

  const unsafeAvatars = [
    'data:image/svg+xml,<svg onload=alert(1)>',
    'data:image/svg+xml;utf8,<svg><script>alert(1)</script></svg>',
    'data:text/html,<script>alert(1)</script>',
    'javascript:alert(1)',
    '//evil.example.com/avatar.png',
    '/assets/../../etc/passwd',
  ];

  for (const unsafe of unsafeAvatars) {
    assert.equal(sanitizeAvatarUrl(unsafe), null, `Expected unsafe avatar to be rejected: ${unsafe}`);
    assert.equal(sanitizeMediaUrl(unsafe), null, `Expected unsafe media URL to be rejected: ${unsafe}`);
  }

  assert.equal(
    sanitizeAvatarUrl('  https://cdn.example.com/avatars/jordan.png  '),
    'https://cdn.example.com/avatars/jordan.png',
  );
  assert.equal(
    sanitizeAvatarUrl('/src/assets/images/builder_avatar.jpg'),
    '/src/assets/images/builder_avatar.jpg',
  );
});

test('frontend never executes wildcard or sensitive-column REST selects on public.profiles', () => {
  const srcDir = path.join(REPO_ROOT, 'src');
  const stack = [srcDir];
  const violations: string[] = [];

  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (/\.(ts|tsx)$/.test(entry.name)) {
        const content = fs.readFileSync(fullPath, 'utf8');
        const profileFromMatches = content.match(
          /\.from\(['"]profiles['"]\)[\s\S]{0,220}?\.select\([^)]*\)/g,
        );
        if (profileFromMatches) {
          for (const snippet of profileFromMatches) {
            if (/\.select\(\s*['"]\*['"]\s*\)/.test(snippet)) {
              violations.push(`${path.relative(REPO_ROOT, fullPath)}: ${snippet}`);
            }
            if (/\b(date_of_birth|first_name|last_name|is_minor|status)\b/.test(snippet)) {
              violations.push(`${path.relative(REPO_ROOT, fullPath)}: ${snippet}`);
            }
          }
        }
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Disallowed direct profiles column selects found:\n${violations.join('\n')}`,
  );
});

test('Phase 2 aligned services and UI enforce V-12 through V-16, V-21, and V-22 boundaries', () => {
  const authSvc = fs.readFileSync(path.join(REPO_ROOT, 'src/services/authService.ts'), 'utf8');
  assert.match(authSvc, /rpc\('get_own_profile'\)/);
  assert.match(authSvc, /discoverable_profile:\s*isMinor\s*\?\s*false\s*:\s*true/);
  assert.match(authSvc, /009_social_profile_security_containment\.sql/);

  const onboardingSvc = fs.readFileSync(
    path.join(REPO_ROOT, 'src/services/onboardingService.ts'),
    'utf8',
  );
  assert.match(onboardingSvc, /rpc\('is_username_available'/);
  assert.match(onboardingSvc, /rpc\('get_discoverable_profiles'/);
  assert.match(onboardingSvc, /rpc\('get_own_profile'\)/);

  const discoverSvc = fs.readFileSync(path.join(REPO_ROOT, 'src/services/discoverService.ts'), 'utf8');
  assert.match(discoverSvc, /rpc\('get_discoverable_profiles'/);
  assert.equal(/\.from\(['"]profiles['"]\)/.test(discoverSvc), false);

  const communitiesSvc = fs.readFileSync(
    path.join(REPO_ROOT, 'src/services/communitiesService.ts'),
    'utf8',
  );
  assert.match(communitiesSvc, /rpc\('get_community_member_counts'/);
  assert.match(communitiesSvc, /if\s*\(logErr\)\s*throw\s+logErr/);

  const supportSvc = fs.readFileSync(path.join(REPO_ROOT, 'src/services/supportService.ts'), 'utf8');
  assert.match(supportSvc, /if\s*\(modErr\)\s*throw\s+modErr/);
  assert.equal(/\.update\(\{\s*status:\s*'deleted'/.test(supportSvc), false);

  const createPostModal = fs.readFileSync(
    path.join(REPO_ROOT, 'src/modules/home/components/CreatePostModal.tsx'),
    'utf8',
  );
  assert.match(createPostModal, /viewerMembershipStatus\s*===\s*'active'/);
  assert.match(createPostModal, /selectedCommunity\?\.viewerRole\s*===\s*'owner'/);
  assert.match(createPostModal, /requirePostApproval/);

  const communityDetail = fs.readFileSync(
    path.join(REPO_ROOT, 'src/modules/communities/pages/CommunityDetailPage.tsx'),
    'utf8',
  );
  assert.match(communityDetail, /canParticipate/);

  const messagesInbox = fs.readFileSync(
    path.join(REPO_ROOT, 'src/modules/messages/pages/MessagesInboxPage.tsx'),
    'utf8',
  );
  assert.match(messagesInbox, /dmAwaitingAcceptance/);
  assert.match(messagesInbox, /dmDeclinedByPeer/);

  const onboardingProfile = fs.readFileSync(
    path.join(REPO_ROOT, 'src/modules/onboarding/pages/OnboardingProfilePage.tsx'),
    'utf8',
  );
  assert.match(onboardingProfile, /disabled=\{Boolean\(isConfigured\s*&&\s*profile\?\.dateOfBirth\)\}/);

  const settingsPage = fs.readFileSync(
    path.join(REPO_ROOT, 'src/modules/settings/pages/SettingsPage.tsx'),
    'utf8',
  );
  assert.equal(
    /disabled=\{savingPrefs\s*\|\|\s*Boolean\(profile\?\.isMinor\)\}/.test(settingsPage),
    false,
    'Discoverability toggle must not be locked for minor accounts',
  );
  assert.match(settingsPage, /checked=\{discoverableProfile\}/);
});

test('static migration 012 checks: minor discoverability restriction removed while DM safeguard stays', () => {
  const migration012Path = path.join(
    REPO_ROOT,
    'supabase/migrations/012_remove_minor_discoverability_restriction.sql',
  );
  assert.equal(fs.existsSync(migration012Path), true, 'Migration 012 file must exist');
  const sql = fs.readFileSync(migration012Path, 'utf8');
  const sqlNoComments = sql.replace(/--.*$/gm, '');

  assert.equal(
    /requires minor profiles to remain non-discoverable/i.test(sqlNoComments),
    false,
    'Migration 012 must not restore the minor non-discoverable exception',
  );
  assert.match(sqlNoComments, /create\s+or\s+replace\s+function\s+public\.guard_user_preferences/i);
  assert.match(sqlNoComments, /Youth Safeguard Mode does not permit direct messages from everyone/i);
  assert.match(sqlNoComments, /create\s+or\s+replace\s+function\s+public\.sync_minor_user_preferences/i);
  assert.match(sqlNoComments, /create\s+or\s+replace\s+function\s+public\.get_discoverable_profiles/i);
  assert.equal(
    /p\.is_minor\s*=\s*false/i.test(sqlNoComments),
    false,
    'Discoverable profiles RPC must not exclude minors',
  );

  const secDefBlocks = sqlNoComments.split(/security\s+definer/gi);
  assert.ok(secDefBlocks.length > 1, 'Expected SECURITY DEFINER functions in migration 012');
  for (let i = 1; i < secDefBlocks.length; i += 1) {
    const headerWindow = secDefBlocks[i].slice(0, 140);
    assert.match(
      headerWindow,
      /set\s+search_path\s*=\s*pg_catalog,\s*public\b/i,
      `SECURITY DEFINER function #${i} in Migration 012 must declare safe search_path`,
    );
  }
});

test('static migration 009 checks: V-12 through V-16, V-21, V-22 triggers, policies, column revokes & safe search_path', () => {
  const migration009Path = path.join(
    REPO_ROOT,
    'supabase/migrations/009_social_profile_security_containment.sql',
  );
  assert.equal(fs.existsSync(migration009Path), true, 'Migration 009 file must exist');
  const sql = fs.readFileSync(migration009Path, 'utf8');
  const sqlNoComments = sql.replace(/--.*$/gm, '');

  // Safeguards: no DROP ... CASCADE, no silent exception swallowing, no current_user IN
  assert.equal(
    /\bdrop\b[\s\S]{0,80}\bcascade\b/i.test(sqlNoComments),
    false,
    'Migration 009 must not use DROP ... CASCADE',
  );
  assert.equal(
    /when\s+others\s+then\s+null/i.test(sqlNoComments),
    false,
    'Migration 009 must not silently swallow errors',
  );
  assert.equal(
    /current_user\s+in\s*\(/i.test(sqlNoComments),
    false,
    'Migration 009 triggers must not rely on current_user inside SECURITY DEFINER execution',
  );

  // Every SECURITY DEFINER function declares explicit safe search_path starting with pg_catalog, public
  const secDefBlocks = sqlNoComments.split(/security\s+definer/gi);
  assert.ok(secDefBlocks.length > 10, 'Expected SECURITY DEFINER functions in migration 009');
  for (let i = 1; i < secDefBlocks.length; i += 1) {
    const headerWindow = secDefBlocks[i].slice(0, 140);
    assert.match(
      headerWindow,
      /set\s+search_path\s*=\s*pg_catalog,\s*public(?:\s*,\s*auth)?\b/i,
      `SECURITY DEFINER function #${i} in Migration 009 must declare safe search_path`,
    );
  }

  // V-12: posts policies, approval queue, announcement & mod-field trigger
  assert.match(sqlNoComments, /create\s+policy\s+"posts_select_visible"\s+on\s+public\.posts[\s\S]*c\.is_private\s*=\s*true/i);
  assert.match(sqlNoComments, /create\s+policy\s+"posts_insert_own"\s+on\s+public\.posts[\s\S]*is_active_community_member/i);
  assert.match(sqlNoComments, /create\s+trigger\s+trg_guard_post_write[\s\S]*before\s+insert\s+or\s+update\s+on\s+public\.posts/i);
  assert.match(sqlNoComments, /new\.moderation_status\s*:=\s*'pending'/i);
  assert.match(sqlNoComments, /Posts cannot be moved between communities/i);
  assert.match(sqlNoComments, /Moderators can only update post moderation status/i);

  // V-13: messaging pending/declined/user_blocks guards
  assert.match(sqlNoComments, /create\s+policy\s+"messages_select_participant"\s+on\s+public\.messages[\s\S]*user_blocks/i);
  assert.match(sqlNoComments, /create\s+policy\s+"messages_insert_participant"\s+on\s+public\.messages[\s\S]*cp_peer\.request_status\s*=\s*'accepted'/i);
  assert.match(sqlNoComments, /create\s+trigger\s+trg_guard_message_insert[\s\S]*before\s+insert\s+on\s+public\.messages/i);
  assert.match(sqlNoComments, /is_trusted_internal_rpc\('start_dm_conversation'\)/i);

  // V-14: profiles, DOB immutability, youth safeguards, column revokes & RPCs
  assert.match(sqlNoComments, /create\s+or\s+replace\s+function\s+public\.enforce_profile_guards/i);
  assert.match(sqlNoComments, /is_trusted_internal_rpc\('delete_own_account'\)/i);
  assert.match(sqlNoComments, /Date of birth cannot be modified once recorded/i);
  assert.match(sqlNoComments, /create\s+trigger\s+trg_sync_minor_user_preferences/i);
  assert.match(sqlNoComments, /create\s+trigger\s+trg_guard_user_preferences/i);
  assert.match(sqlNoComments, /revoke\s+select\s+on\s+public\.profiles\s+from\s+anon,\s*authenticated/i);
  assert.match(sqlNoComments, /grant\s+select\s*\([\s\S]*\)\s*on\s+public\.profiles\s+to\s+anon,\s*authenticated/i);
  assert.match(sqlNoComments, /create\s+or\s+replace\s+function\s+public\.can_view_profile/i);
  assert.match(sqlNoComments, /create\s+or\s+replace\s+function\s+public\.get_own_profile/i);
  assert.match(sqlNoComments, /create\s+or\s+replace\s+function\s+public\.is_username_available/i);
  assert.match(sqlNoComments, /create\s+or\s+replace\s+function\s+public\.get_discoverable_profiles/i);

  // V-15: comments target visibility, lock check, blocks & moderation
  assert.match(sqlNoComments, /create\s+or\s+replace\s+function\s+public\.can_view_comment_target/i);
  assert.match(sqlNoComments, /create\s+or\s+replace\s+function\s+public\.can_comment_on_target/i);
  assert.match(sqlNoComments, /create\s+trigger\s+trg_guard_comment_write[\s\S]*before\s+insert\s+or\s+update\s+on\s+public\.comments/i);

  // V-16: community_memberships privacy & member count RPC
  assert.match(sqlNoComments, /create\s+policy\s+"community_memberships_select"\s+on\s+public\.community_memberships[\s\S]*auth\.uid\(\)\s+is\s+not\s+null/i);
  assert.match(sqlNoComments, /create\s+or\s+replace\s+function\s+public\.get_community_member_counts/i);

  // V-21: discussions & follows
  assert.match(sqlNoComments, /create\s+trigger\s+trg_guard_discussion_write[\s\S]*before\s+insert\s+or\s+update\s+on\s+public\.community_discussions/i);
  assert.match(sqlNoComments, /create\s+policy\s+"follows_insert_own"\s+on\s+public\.follows[\s\S]*can_follow_user/i);
  assert.match(sqlNoComments, /create\s+trigger\s+trg_cleanup_follows_on_block/i);

  // V-22: moderation_actions
  assert.match(sqlNoComments, /create\s+policy\s+"moderation_actions_select_mod"\s+on\s+public\.moderation_actions/i);
  assert.match(sqlNoComments, /create\s+policy\s+"moderation_actions_insert_mod"\s+on\s+public\.moderation_actions/i);
  assert.match(sqlNoComments, /create\s+trigger\s+trg_guard_moderation_action_insert[\s\S]*before\s+insert\s+on\s+public\.moderation_actions/i);

  // Phase 2 runtime SQL suite safety checks
  const runtimeSqlPath = path.join(REPO_ROOT, 'tests/phase2-rls-runtime.sql');
  assert.equal(fs.existsSync(runtimeSqlPath), true, 'Phase 2 runtime SQL harness must exist');
  const runtimeSql = fs.readFileSync(runtimeSqlPath, 'utf8').replace(/--.*$/gm, '');
  assert.match(runtimeSql, /^\s*begin\s*;/i, 'Phase 2 runtime SQL suite must start a transaction');
  assert.match(runtimeSql, /\brollback\s*;\s*$/i, 'Phase 2 runtime SQL suite must end with ROLLBACK');
  assert.equal(/\bcommit\s*;/i.test(runtimeSql), false, 'Phase 2 runtime SQL suite must never COMMIT');
  assert.match(runtimeSql, /get_own_profile\(\)/i);
  assert.match(runtimeSql, /get_discoverable_profiles/i);
  assert.match(runtimeSql, /get_community_member_counts/i);
  assert.match(runtimeSql, /delete_own_account\(\)/i);
  assert.match(runtimeSql, /moderation_actions/i);
});
