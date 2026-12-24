import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isNetworkError, retryOnNetworkError } from '../lib/network';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  fetchOrCreateUserRecord,
  formatAuthError,
  signOutAccount,
} from '../services/authService';
import type { UserPreferences, UserProfile } from '../types/domain';
import { useTheme } from './ThemeContext';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  preferences: UserPreferences | null;
  isLoading: boolean;
  isConfigured: boolean;
  isRecoverySession: boolean;
  authError: string | null;
  pendingVerificationEmail: string;
  setPendingVerificationEmail: (email: string) => void;
  clearRecoverySession: () => void;
  clearAuthError: () => void;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export async function initializeAuthSession(params: {
  getSession: () => Promise<{ data: { session: Session | null }; error?: unknown }>;
  loadUserRecords: (user: User | null) => Promise<void>;
  onSession: (session: Session | null) => void;
  onAuthError: (message: string | null) => void;
  onFinishLoading: () => void;
}): Promise<void> {
  try {
    const { data, error } = await params.getSession();
    if (error) {
      params.onSession(null);
      params.onAuthError(formatAuthError(error));
      return;
    }
    params.onAuthError(null);
    params.onSession(data.session ?? null);
    await params.loadUserRecords(data.session?.user ?? null);
  } catch (err) {
    params.onSession(null);
    params.onAuthError(formatAuthError(err));
  } finally {
    params.onFinishLoading();
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { setTheme } = useTheme();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured);
  const [isRecoverySession, setIsRecoverySession] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState('');

  // A connection problem is not an error: the loading screen stays up and the
  // request is retried until it succeeds or the member signs out.
  const aliveRef = useRef(true);
  const activeUserIdRef = useRef<string | null>(null);

  const loadUserRecords = useCallback(
    async (activeUser: User | null) => {
      if (!activeUser || !isSupabaseConfigured) {
        setProfile(null);
        setPreferences(null);
        setAuthError(null);
        return;
      }
      setAuthError(null);
      try {
        const result = await retryOnNetworkError(
          () => fetchOrCreateUserRecord(activeUser),
          {
            isActive: () =>
              aliveRef.current && activeUserIdRef.current === activeUser.id,
            onRetry: () => setIsLoading(true),
          },
        );
        if (!aliveRef.current || activeUserIdRef.current !== activeUser.id) return;
        setProfile(result.profile);
        setPreferences(result.preferences);
        if (result.preferences?.theme) {
          setTheme(result.preferences.theme);
        }
        setIsLoading(false);
      } catch (err) {
        // A newer session or a sign-out makes this attempt stale.
        if (!aliveRef.current || activeUserIdRef.current !== activeUser.id) return;
        if (isNetworkError(err)) {
          // Stay on the loading screen instead of showing a connection error.
          setIsLoading(true);
          return;
        }
        setProfile(null);
        setPreferences(null);
        setAuthError(formatAuthError(err));
      }
    },
    [setTheme],
  );

  useEffect(() => {
    aliveRef.current = true;
    if (!isSupabaseConfigured || !supabase) {
      setIsLoading(false);
      return () => {
        aliveRef.current = false;
      };
    }

    const client = supabase;

    void initializeAuthSession({
      getSession: () =>
        retryOnNetworkError(
          async () => {
            const result = await client.auth.getSession();
            // A lost connection resolves as an error object, not a throw.
            if (result.error && isNetworkError(result.error)) throw result.error;
            return result;
          },
          { isActive: () => aliveRef.current },
        ),
      loadUserRecords: async (activeUser) => {
        if (!aliveRef.current) return;
        await loadUserRecords(activeUser);
      },
      onSession: (nextSession) => {
        if (!aliveRef.current) return;
        activeUserIdRef.current = nextSession?.user?.id ?? null;
        setSession(nextSession);
      },
      onAuthError: (message) => {
        if (aliveRef.current) setAuthError(message);
      },
      onFinishLoading: () => {
        if (aliveRef.current) setIsLoading(false);
      },
    });

    const { data: subscription } = client.auth.onAuthStateChange(
      async (event, nextSession) => {
        if (!aliveRef.current) return;
        activeUserIdRef.current = nextSession?.user?.id ?? null;
        setSession(nextSession ?? null);
        if (event === 'PASSWORD_RECOVERY') {
          setIsRecoverySession(true);
        }
        if (event === 'SIGNED_OUT') {
          setIsRecoverySession(false);
          setProfile(null);
          setPreferences(null);
          setAuthError(null);
          setIsLoading(false);
          return;
        }
        // Supabase holds its auth lock while this callback runs, so issuing another
        // Supabase request here can deadlock the sign-in that emitted the event
        // (password and Google sign-in both go through this path).
        setTimeout(() => {
          if (!aliveRef.current) return;
          void loadUserRecords(nextSession?.user ?? null);
        }, 0);
      },
    );

    return () => {
      aliveRef.current = false;
      subscription.subscription.unsubscribe();
    };
  }, [loadUserRecords]);

  const refreshProfile = useCallback(async () => {
    await loadUserRecords(session?.user ?? null);
  }, [loadUserRecords, session]);

  const signOut = useCallback(async () => {
    await signOutAccount();
    activeUserIdRef.current = null;
    setSession(null);
    setProfile(null);
    setPreferences(null);
    setIsRecoverySession(false);
    setAuthError(null);
    setIsLoading(false);
  }, []);

  const clearRecoverySession = useCallback(() => {
    setIsRecoverySession(false);
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        preferences,
        isLoading,
        isConfigured: isSupabaseConfigured,
        isRecoverySession,
        authError,
        pendingVerificationEmail,
        setPendingVerificationEmail,
        clearRecoverySession,
        clearAuthError,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
