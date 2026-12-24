import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { SupabaseClient } from '@supabase/supabase-js';

import { configureSupabaseForTests } from '../src/lib/supabase.ts';
import { formatAuthError, signInWithGoogle } from '../src/services/authService.ts';

type Recorded = { method: string; args: unknown[] };

function createStubClient(handler?: (params: unknown) => Promise<unknown>): {
  client: SupabaseClient;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const client = {
    auth: {
      signInWithOAuth: async (params?: unknown) => {
        calls.push({ method: 'signInWithOAuth', args: [params] });
        if (handler) return handler(params);
        return {
          data: { provider: 'google', url: 'https://accounts.google.com/o/oauth2/v2/auth' },
          error: null,
        };
      },
    },
  } as unknown as SupabaseClient;

  return { client, calls };
}

function installBrowserOrigin(origin: string): void {
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { location: { origin } },
  });
}

function clearBrowserOrigin(): void {
  // @ts-expect-error the test runtime has no browser window by default
  delete globalThis.window;
}

test('Google sign-in asks Supabase for the Google provider and returns to the app', async () => {
  installBrowserOrigin('https://app.techtotsgen.test');
  const { client, calls } = createStubClient();
  configureSupabaseForTests({ isConfigured: true, client });
  try {
    const data = await signInWithGoogle();
    assert.equal(data?.provider, 'google');
    assert.deepEqual(
      calls.map((call) => call.method),
      ['signInWithOAuth'],
    );
    assert.deepEqual(calls[0].args[0], {
      provider: 'google',
      options: { redirectTo: 'https://app.techtotsgen.test/auth/callback' },
    });
  } finally {
    configureSupabaseForTests(null);
    clearBrowserOrigin();
  }
});

test('Google sign-in explains that Supabase is not configured', async () => {
  configureSupabaseForTests({ isConfigured: false, client: null });
  try {
    await assert.rejects(() => signInWithGoogle(), /credentials are not configured/);
  } finally {
    configureSupabaseForTests(null);
  }
});

test('a disabled Google provider is explained in plain language', () => {
  assert.match(
    formatAuthError(new Error('Unsupported provider: provider is not enabled')),
    /Google sign-in is not enabled for this project/,
  );
  assert.match(
    formatAuthError(new Error('Email not confirmed')),
    /Check your inbox for the verification link/,
  );
  assert.match(formatAuthError(new Error('email rate limit exceeded')), /Too many emails requested/);
});

test('the app ships Google and password sign-in only', () => {
  const authService = readFileSync(new URL('../src/services/authService.ts', import.meta.url), 'utf8');
  const signInPage = readFileSync(
    new URL('../src/modules/auth/pages/SignInPage.tsx', import.meta.url),
    'utf8',
  );
  const verifyPage = readFileSync(
    new URL('../src/modules/auth/pages/VerifyAccountPage.tsx', import.meta.url),
    'utf8',
  );
  const settingsPage = readFileSync(
    new URL('../src/modules/settings/pages/SettingsPage.tsx', import.meta.url),
    'utf8',
  );

  for (const source of [authService, signInPage, verifyPage, settingsPage]) {
    assert.doesNotMatch(source, /passkey/i);
    assert.doesNotMatch(source, /one-time/i);
    assert.doesNotMatch(source, /signInWithOtp|verifyOtp/);
  }

  assert.match(authService, /export async function signInWithGoogle/);
  assert.match(authService, /export async function signInWithPassword/);
  assert.match(signInPage, /Continue with Google/);
  assert.doesNotMatch(signInPage, /\b6-digit\b/i);
  assert.doesNotMatch(verifyPage, /digits\.map|Verify code/);
});
