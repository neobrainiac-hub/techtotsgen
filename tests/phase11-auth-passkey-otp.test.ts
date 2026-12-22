import assert from 'node:assert/strict';
import test from 'node:test';
import type { SupabaseClient } from '@supabase/supabase-js';

import { configureSupabaseForTests } from '../src/lib/supabase.ts';
import {
  deleteAccountPasskey,
  formatAuthError,
  isPasskeySupported,
  listAccountPasskeys,
  registerPasskey,
  sendEmailOtp,
  signInWithPasskey,
  verifyEmailOtp,
} from '../src/services/authService.ts';

type Recorded = { method: string; args: unknown[] };

type StubHandlers = {
  signInWithOtp?: (params: unknown) => Promise<unknown>;
  verifyOtp?: (params: unknown) => Promise<unknown>;
  signInWithPasskey?: (params: unknown) => Promise<unknown>;
  registerPasskey?: (params: unknown) => Promise<unknown>;
  listPasskeys?: (params: unknown) => Promise<unknown>;
  deletePasskey?: (params: unknown) => Promise<unknown>;
};

function createStubClient(handlers: StubHandlers = {}): {
  client: SupabaseClient;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const track =
    (method: string, handler?: (params: unknown) => Promise<unknown>) =>
    async (params?: unknown) => {
      calls.push({ method, args: [params] });
      if (handler) return handler(params);
      return { data: {}, error: null };
    };

  const client = {
    auth: {
      signInWithOtp: track('signInWithOtp', handlers.signInWithOtp),
      verifyOtp: track('verifyOtp', handlers.verifyOtp),
      signInWithPasskey: track('signInWithPasskey', handlers.signInWithPasskey),
      registerPasskey: track('registerPasskey', handlers.registerPasskey),
      passkey: {
        list: track('passkey.list', handlers.listPasskeys),
        delete: track('passkey.delete', handlers.deletePasskey),
      },
    },
  } as unknown as SupabaseClient;

  return { client, calls };
}

function installBrowserGlobals(isSecureContext: boolean): void {
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      isSecureContext,
      PublicKeyCredential: function PublicKeyCredential() {},
    },
  });
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      credentials: {
        create: () => undefined,
        get: () => undefined,
      },
    },
  });
}

test('passkeys report unsupported outside a browser runtime', () => {
  assert.equal(isPasskeySupported(), false);
});

test('passkeys require a secure context before the UI offers them', () => {
  installBrowserGlobals(false);
  assert.equal(isPasskeySupported(), false);

  installBrowserGlobals(true);
  assert.equal(isPasskeySupported(), true);
});

test('passkey and one-time-code flows explain that Supabase is not configured', async () => {
  configureSupabaseForTests({ isConfigured: false, client: null });
  try {
    await assert.rejects(() => signInWithPasskey(), /credentials are not configured/);
    await assert.rejects(() => sendEmailOtp('learner@example.com'), /credentials are not configured/);
    await assert.rejects(() => verifyEmailOtp('learner@example.com', '123456'), /credentials are not configured/);
  } finally {
    configureSupabaseForTests(null);
  }
});

test('signInWithPasskey runs the Supabase passkey ceremony and returns the session', async () => {
  installBrowserGlobals(true);
  const { client, calls } = createStubClient({
    signInWithPasskey: async () => ({
      data: { session: { access_token: 'passkey-token' }, user: { id: 'user-1' } },
      error: null,
    }),
  });
  configureSupabaseForTests({ isConfigured: true, client });
  try {
    const data = await signInWithPasskey();
    assert.equal(data?.session?.access_token, 'passkey-token');
    assert.deepEqual(
      calls.map((call) => call.method),
      ['signInWithPasskey'],
    );
  } finally {
    configureSupabaseForTests(null);
  }
});

test('a cancelled passkey prompt becomes an actionable message', async () => {
  installBrowserGlobals(true);
  const { client } = createStubClient({
    signInWithPasskey: async () => ({
      data: null,
      error: { name: 'NotAllowedError', message: 'The operation either timed out or was not allowed.' },
    }),
  });
  configureSupabaseForTests({ isConfigured: true, client });
  try {
    await assert.rejects(() => signInWithPasskey(), /cancelled or timed out/);
  } finally {
    configureSupabaseForTests(null);
  }
});

test('an insecure connection surfaces a passkey message instead of a raw browser error', async () => {
  installBrowserGlobals(true);
  const { client } = createStubClient({
    signInWithPasskey: async () => ({
      data: null,
      error: { name: 'SecurityError', message: 'The operation is insecure.' },
    }),
  });
  configureSupabaseForTests({ isConfigured: true, client });
  try {
    await assert.rejects(() => signInWithPasskey(), /secure connection/);
  } finally {
    configureSupabaseForTests(null);
  }
});

test('passkey enrolment, listing and removal use the Supabase passkey API', async () => {
  installBrowserGlobals(true);
  const { client, calls } = createStubClient({
    registerPasskey: async () => ({ data: { id: 'pk-1', friendly_name: 'Chrome' }, error: null }),
    listPasskeys: async () => ({
      data: [{ id: 'pk-1', friendly_name: 'Chrome', created_at: '2026-01-01T00:00:00.000Z' }],
      error: null,
    }),
    deletePasskey: async () => ({ data: null, error: null }),
  });
  configureSupabaseForTests({ isConfigured: true, client });
  try {
    const created = await registerPasskey();
    assert.equal(created?.id, 'pk-1');

    const list = await listAccountPasskeys();
    assert.equal(list.length, 1);
    assert.equal(list[0].friendly_name, 'Chrome');

    await deleteAccountPasskey('pk-1');
    assert.deepEqual(
      calls.map((call) => call.method),
      ['registerPasskey', 'passkey.list', 'passkey.delete'],
    );
    assert.deepEqual(calls[2].args[0], { passkeyId: 'pk-1' });
  } finally {
    configureSupabaseForTests(null);
  }
});

test('one-time codes never create users and verify with the matching Supabase type', async () => {
  const { client, calls } = createStubClient({
    verifyOtp: async () => ({
      data: { session: { access_token: 'otp-token' }, user: { id: 'user-1' } },
      error: null,
    }),
  });
  configureSupabaseForTests({ isConfigured: true, client });
  try {
    await sendEmailOtp('learner@example.com');
    await verifyEmailOtp('learner@example.com', '123456');
    await verifyEmailOtp('learner@example.com', '654321', 'email');

    const request = calls[0].args[0] as {
      email: string;
      options: { shouldCreateUser: boolean };
    };
    assert.equal(request.email, 'learner@example.com');
    assert.equal(request.options.shouldCreateUser, false);

    assert.deepEqual(calls[1].args[0], {
      email: 'learner@example.com',
      token: '123456',
      type: 'signup',
    });
    assert.deepEqual(calls[2].args[0], {
      email: 'learner@example.com',
      token: '654321',
      type: 'email',
    });
  } finally {
    configureSupabaseForTests(null);
  }
});

test('one-time-code and passkey failures are explained in plain language', () => {
  assert.match(
    formatAuthError(new Error('Signups not allowed for otp')),
    /Create an account first/,
  );
  assert.match(
    formatAuthError(new Error('Token has expired or is invalid')),
    /incorrect or has expired/,
  );
  assert.match(formatAuthError(new Error('email rate limit exceeded')), /Too many codes requested/);
  assert.match(
    formatAuthError(new Error('Passkeys are not enabled for this project')),
    /Enable passkeys/,
  );
});
