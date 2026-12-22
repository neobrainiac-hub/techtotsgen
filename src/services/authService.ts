import type { PasskeyListItem, User } from '@supabase/supabase-js';
import { z } from 'zod';
import { isSchemaMissingError, isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  NotificationSettings,
  PlatformRole,
  PrimaryRole,
  ThemeMode,
  UserPreferences,
  UserProfile,
} from '../types/domain';

export const signInSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters long.'),
});

export const signUpSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your full name.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long.')
    .regex(/[A-Za-z]/, 'Include at least one letter in your password.')
    .regex(/[0-9]/, 'Include at least one number in your password.'),
  acceptedTerms: z.literal(true, {
    error: 'You must agree to the Terms & Conditions and Privacy Policy.',
  }),
});

export const emailOnlySchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

export const otpSchema = z.object({
  email: z.string().trim().email('Please enter your email address first.'),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the full 6-digit numeric verification code.'),
});

export const resetPasswordSchema = z
  .object({
    password: z.string().min(8, 'Password must be at least 8 characters long.'),
    confirmPassword: z.string().min(8, 'Please confirm your new password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords must match.',
    path: ['confirmPassword'],
  });

export function formatAuthError(error: unknown): string {
  let msg = '';
  if (error instanceof Error) {
    msg = error.message;
  } else if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof (error as { message?: unknown }).message === 'string'
  ) {
    msg = (error as { message: string }).message;
  }

  if (isSchemaMissingError(error)) {
    return 'Your Supabase tables are not initialized yet. Run supabase/migrations/001_initial_schema.sql through 011_permissions_rls_cycle_and_block_fix.sql in your Supabase SQL Editor, then retry.';
  }

  if (msg) {
    const lower = msg.toLowerCase();
    if (lower.includes('invalid login credentials')) {
      return 'The email or password you entered does not match our records.';
    }
    if (lower.includes('email not confirmed')) {
      return 'Please verify your email address before signing in. You can enter your 6-digit code or resend the email.';
    }
    if (lower.includes('user already registered')) {
      return 'An account with this email already exists. Try signing in instead.';
    }
    if (lower.includes('signups not allowed for otp')) {
      return 'We could not find an account for that email address. Create an account first, then sign in with a one-time code.';
    }
    if (lower.includes('token has expired or is invalid') || lower.includes('invalid otp')) {
      return 'That code is incorrect or has expired. Request a new one and try again.';
    }
    if (
      lower.includes('email rate limit exceeded') ||
      lower.includes('over_email_send_rate_limit') ||
      lower.includes('for security purposes')
    ) {
      return 'Too many codes requested. Wait a minute, then try again.';
    }
    if (lower.includes('passkey') && (lower.includes('not enabled') || lower.includes('disabled'))) {
      return 'Passkeys are not enabled for this project yet. Enable passkeys in your Supabase Auth settings, then try again.';
    }
    return msg;
  }

  return 'Unable to complete this request. Please try again.';
}

function getAppOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
  return env.VITE_APP_URL || '';
}

function mapProfileRow(row: Record<string, unknown>): UserProfile {
  return {
    id: String(row.id),
    username: typeof row.username === 'string' ? row.username : '',
    firstName: typeof row.first_name === 'string' ? row.first_name : '',
    lastName: typeof row.last_name === 'string' ? row.last_name : '',
    displayName: typeof row.display_name === 'string' ? row.display_name : '',
    bio: typeof row.bio === 'string' ? row.bio : '',
    avatarUrl: typeof row.avatar_url === 'string' ? row.avatar_url : null,
    dateOfBirth: typeof row.date_of_birth === 'string' ? row.date_of_birth : null,
    isMinor: Boolean(row.is_minor),
    primaryRole: (row.primary_role as PrimaryRole) || 'learner',
    platformRole: (row.platform_role as PlatformRole) || 'user',
    onboardingCompleted: Boolean(row.onboarding_completed),
  };
}

function mapPreferencesRow(row: Record<string, unknown>): UserPreferences {
  const notif = (row.notification_settings as Partial<NotificationSettings> | null) || {};
  return {
    theme: (row.theme as ThemeMode) === 'light' ? 'light' : 'dark',
    readerFontSize: (row.reader_font_size as 'sm' | 'md' | 'lg') || 'md',
    reducedMotion: Boolean(row.reduced_motion),
    alwaysShowCaptions:
      row.always_show_captions === undefined ? true : Boolean(row.always_show_captions),
    showOnlineStatus:
      row.show_online_status === undefined ? true : Boolean(row.show_online_status),
    // Direct messages are open to every member; only an explicit pause restricts them.
    dmPermission: row.dm_permission === 'none' ? 'none' : 'everyone',
    discoverableProfile: row.discoverable_profile === undefined ? true : Boolean(row.discoverable_profile),
    notificationSettings: {
      replies: notif.replies ?? true,
      mentions: notif.mentions ?? true,
      events: notif.events ?? true,
      live: notif.live ?? true,
      digest: notif.digest ?? false,
    },
  };
}

export async function signInWithPassword(email: string, password: string) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signUpWithEmail(fullName: string, email: string, password: string) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }
  const origin = getAppOrigin();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: origin ? `${origin}/auth/verify` : undefined,
      data: {
        full_name: fullName.trim(),
      },
    },
  });
  if (error) throw error;
  return data;
}

export async function sendEmailOtp(email: string) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }
  const origin = getAppOrigin();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: origin ? `${origin}/auth/verify` : undefined,
    },
  });
  if (error) throw error;
}

export async function verifyEmailOtp(email: string, token: string, type: 'signup' | 'email' = 'signup') {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }
  const { data, error } = await supabase.auth.verifyOtp({
    email,
    token,
    type,
  });
  if (error) throw error;
  return data;
}

export async function resendVerificationEmail(email: string) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }
  const origin = getAppOrigin();
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email,
    options: {
      emailRedirectTo: origin ? `${origin}/auth/verify` : undefined,
    },
  });
  if (error) throw error;
}

export async function sendPasswordResetEmail(email: string) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }
  const origin = getAppOrigin();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: origin ? `${origin}/auth/recovery` : undefined,
  });
  if (error) throw error;
}

export async function updateAccountPassword(newPassword: string) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }
  const { data, error } = await supabase.auth.updateUser({
    password: newPassword,
  });
  if (error) throw error;
  return data;
}

export async function signOutAccount() {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export function isPasskeySupported(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  // WebAuthn ceremonies are refused outside a secure context (https or localhost),
  // so reporting support there would only produce a confusing browser error.
  if (window.isSecureContext === false) {
    return false;
  }
  return (
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator.credentials?.create === 'function' &&
    typeof navigator.credentials?.get === 'function'
  );
}

function readErrorField(error: unknown, field: 'name' | 'code'): string {
  if (typeof error !== 'object' || error === null || !(field in error)) return '';
  const value = (error as Record<string, unknown>)[field];
  return typeof value === 'string' ? value : '';
}

function formatPasskeyError(error: unknown): string {
  const name = readErrorField(error, 'name');
  const code = readErrorField(error, 'code');

  if (name === 'NotAllowedError' || code === 'ERROR_CEREMONY_ABORTED') {
    return 'The passkey prompt was cancelled or timed out. Please try again.';
  }
  if (name === 'InvalidStateError' || code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED') {
    return 'This device already has a passkey registered for your account.';
  }
  if (name === 'SecurityError') {
    return 'Passkeys need a secure connection. Open TechTotsGen over https and try again.';
  }
  if (
    name === 'NotSupportedError' ||
    code === 'ERROR_AUTHENTICATOR_MISSING_DISCOVERABLE_CREDENTIAL_SUPPORT' ||
    code === 'ERROR_AUTHENTICATOR_MISSING_USER_VERIFICATION_SUPPORT'
  ) {
    return 'This device cannot store a passkey. Try another device, or sign in with your email and password.';
  }
  return formatAuthError(error);
}

export async function signInWithPasskey() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }
  if (!isPasskeySupported()) {
    throw new Error('This browser does not support passkeys.');
  }
  const { data, error } = await supabase.auth.signInWithPasskey();
  if (error) throw new Error(formatPasskeyError(error));
  return data;
}

export async function registerPasskey(): Promise<PasskeyListItem | null> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }
  if (!isPasskeySupported()) {
    throw new Error('This browser does not support passkeys.');
  }
  const { data, error } = await supabase.auth.registerPasskey();
  if (error) throw new Error(formatPasskeyError(error));
  return (data as PasskeyListItem | null) ?? null;
}

export async function listAccountPasskeys(): Promise<PasskeyListItem[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase.auth.passkey.list();
  if (error) throw new Error(formatPasskeyError(error));
  return data ?? [];
}

export async function deleteAccountPasskey(passkeyId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment credentials are not configured yet.');
  }
  const { error } = await supabase.auth.passkey.delete({ passkeyId });
  if (error) throw new Error(formatPasskeyError(error));
}

export async function fetchOrCreateUserRecord(user: User): Promise<{
  profile: UserProfile | null;
  preferences: UserPreferences | null;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { profile: null, preferences: null };
  }

  let profileRow: Record<string, unknown> | null = null;
  const { data: ownRpcProfile, error: ownRpcErr } = await supabase
    .rpc('get_own_profile')
    .maybeSingle();

  if (!ownRpcErr) {
    profileRow = (ownRpcProfile as Record<string, unknown> | null) ?? null;
  } else if (isSchemaMissingError(ownRpcErr) || ownRpcErr.code === 'PGRST202') {
    const { data: fallbackProfile, error: profileErr } = await supabase
      .from('profiles')
      .select(
        'id, username, display_name, bio, avatar_url, primary_role, platform_role, onboarding_completed',
      )
      .eq('id', user.id)
      .maybeSingle();

    if (profileErr) throw profileErr;
    profileRow = (fallbackProfile as Record<string, unknown> | null) ?? null;
  } else {
    throw ownRpcErr;
  }

  if (!profileRow) {
    const fullName =
      typeof user.user_metadata?.full_name === 'string'
        ? user.user_metadata.full_name.trim()
        : '';
    const parts = fullName.split(/\s+/).filter(Boolean);
    const firstName = parts[0] || '';
    const lastName = parts.slice(1).join(' ');

    // Use a plain INSERT: ON CONFLICT DO UPDATE on first_name/last_name is
    // rejected because those columns are hidden from client SELECT grants.
    const { error: insertErr } = await supabase
      .from('profiles')
      .insert({
        id: user.id,
        first_name: firstName,
        last_name: lastName,
        display_name: fullName,
        onboarding_completed: false,
      });

    if (insertErr && insertErr.code !== '23505') throw insertErr;

    const { data: reloadedOwn, error: reloadErr } = await supabase
      .rpc('get_own_profile')
      .maybeSingle();

    if (!reloadErr && reloadedOwn) {
      profileRow = reloadedOwn as Record<string, unknown>;
    } else {
      const { data: fallbackReload, error: fallbackReloadErr } = await supabase
        .from('profiles')
        .select(
          'id, username, display_name, bio, avatar_url, primary_role, platform_role, onboarding_completed',
        )
        .eq('id', user.id)
        .single();
      if (fallbackReloadErr) throw fallbackReloadErr;
      profileRow = fallbackReload as Record<string, unknown>;
    }
  }

  const { data: existingPrefs, error: prefsErr } = await supabase
    .from('user_preferences')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  if (prefsErr) {
    throw prefsErr;
  }

  let prefsRow = existingPrefs as Record<string, unknown> | null;

  if (!prefsRow) {
    const { data: insertedPrefs, error: insertPrefsErr } = await supabase
      .from('user_preferences')
      .upsert(
        {
          user_id: user.id,
          dm_permission: 'everyone',
          // Discoverability is a per-user choice for everyone, minors included.
          discoverable_profile: true,
        },
        { onConflict: 'user_id' },
      )
      .select('*')
      .single();

    if (insertPrefsErr) throw insertPrefsErr;
    prefsRow = insertedPrefs as Record<string, unknown>;
  }

  return {
    profile: mapProfileRow(profileRow),
    preferences: mapPreferencesRow(prefsRow),
  };
}
