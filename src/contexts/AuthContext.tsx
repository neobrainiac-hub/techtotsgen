import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  fetchOrCreateUserRecord,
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
  pendingVerificationEmail: string;
  setPendingVerificationEmail: (email: string) => void;
  clearRecoverySession: () => void;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { setTheme } = useTheme();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured);
  const [isRecoverySession, setIsRecoverySession] = useState(false);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState('');

  const loadUserRecords = useCallback(
    async (activeUser: User | null) => {
      if (!activeUser || !isSupabaseConfigured) {
        setProfile(null);
        setPreferences(null);
        return;
      }
      try {
        const result = await fetchOrCreateUserRecord(activeUser);
        setProfile(result.profile);
        setPreferences(result.preferences);
        if (result.preferences?.theme) {
          setTheme(result.preferences.theme);
        }
      } catch {
        setProfile(null);
        setPreferences(null);
      }
    },
    [setTheme],
  );

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setIsLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!mounted) return;
        setSession(data.session ?? null);
        await loadUserRecords(data.session?.user ?? null);
        if (mounted) setIsLoading(false);
      })
      .catch(() => {
        if (mounted) setIsLoading(false);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      async (event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession ?? null);
        if (event === 'PASSWORD_RECOVERY') {
          setIsRecoverySession(true);
        }
        if (event === 'SIGNED_OUT') {
          setIsRecoverySession(false);
          setProfile(null);
          setPreferences(null);
          return;
        }
        await loadUserRecords(nextSession?.user ?? null);
      },
    );

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [loadUserRecords]);

  const refreshProfile = useCallback(async () => {
    await loadUserRecords(session?.user ?? null);
  }, [loadUserRecords, session]);

  const signOut = useCallback(async () => {
    await signOutAccount();
    setSession(null);
    setProfile(null);
    setPreferences(null);
    setIsRecoverySession(false);
  }, []);

  const clearRecoverySession = useCallback(() => {
    setIsRecoverySession(false);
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
        pendingVerificationEmail,
        setPendingVerificationEmail,
        clearRecoverySession,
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
