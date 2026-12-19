import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
const supabaseUrl = env.VITE_SUPABASE_URL;
const supabaseAnonKey = env.VITE_SUPABASE_ANON_KEY;

const initialIsConfigured = Boolean(supabaseUrl && supabaseAnonKey);
const initialSupabaseClient: SupabaseClient | null = initialIsConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export let isSupabaseConfigured = initialIsConfigured;

export let supabase: SupabaseClient | null = initialSupabaseClient;

export function isProductionEnvironment(
  envOverride?: { PROD?: boolean | string; MODE?: string },
): boolean {
  if (envOverride) {
    return Boolean(
      envOverride.PROD === true ||
        envOverride.PROD === 'true' ||
        envOverride.MODE === 'production',
    );
  }
  const viteEnv = (import.meta as { env?: { PROD?: boolean | string; MODE?: string } }).env;
  return Boolean(
    viteEnv?.PROD === true || viteEnv?.PROD === 'true' || viteEnv?.MODE === 'production',
  );
}

export function configureSupabaseForTests(
  next: { isConfigured: boolean; client: SupabaseClient | null } | null,
): void {
  if (typeof window !== 'undefined' && isProductionEnvironment()) {
    throw new Error('Test runtime overrides are not permitted in production.');
  }
  if (next === null) {
    isSupabaseConfigured = initialIsConfigured;
    supabase = initialSupabaseClient;
    return;
  }
  isSupabaseConfigured = next.isConfigured;
  supabase = next.client;
}

export function isSchemaMissingError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = 'code' in error && typeof error.code === 'string' ? error.code : '';
  const msg =
    'message' in error && typeof error.message === 'string' ? error.message.toLowerCase() : '';
  return (
    code === 'PGRST205' ||
    code === 'PGRST204' ||
    code === '42P01' ||
    msg.includes('schema cache') ||
    msg.includes('could not find the table') ||
    (msg.includes('relation') && msg.includes('does not exist'))
  );
}

