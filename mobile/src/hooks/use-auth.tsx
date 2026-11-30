import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

import { supabase } from '@/lib/supabase';
import { getMyProfile } from '@/services/profile';
import type { UserProfile } from '@/types/models';

type AuthContextValue = {
  session: Session | null;
  profile: UserProfile | null;
  /** True until the stored session and its profile have been loaded once. */
  loading: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/** Logs a sign-in / app open for the admin Sign-ins page. The database skips repeats within 30 minutes. */
function recordLogin() {
  supabase.rpc('record_login', { p_platform: Platform.OS }).then(
    () => {},
    () => {},
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (userId: string | undefined) => {
    setProfile(userId ? await getMyProfile(userId) : null);
  }, []);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      await loadProfile(data.session?.user.id).catch(() => setProfile(null));
      if (active) setLoading(false);
    });

    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      // Supabase warns against awaiting other client calls inside this callback.
      setTimeout(() => {
        loadProfile(next?.user.id).catch(() => setProfile(null));
        if (next && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) recordLogin();
      }, 0);
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [loadProfile]);

  // Coming back to the app counts as a visit too, not only a fresh sign-in.
  const signedIn = Boolean(session);
  useEffect(() => {
    if (!signedIn || Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (status) => {
      if (status === 'active') recordLogin();
    });
    return () => sub.remove();
  }, [signedIn]);

  const refreshProfile = useCallback(
    () => loadProfile(session?.user.id),
    [loadProfile, session?.user.id],
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  return (
    <AuthContext.Provider value={{ session, profile, loading, refreshProfile, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
