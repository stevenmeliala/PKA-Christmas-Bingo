import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import {
  checkIsAdmin,
  getSession,
  onAuthStateChange,
  signInAdmin,
  signInAnonymously,
  signOut,
} from './authService';
import { isSupabaseConfigured } from '../../lib/supabase';

export interface AuthContextValue {
  user: User | null;
  session: Session | null;
  isAnonymous: boolean;
  isAdmin: boolean;
  loading: boolean;
  ensureAnonymousSession: () => Promise<User>;
  loginAdmin: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const syncAdminStatus = useCallback(async (nextSession: Session | null) => {
    const u = nextSession?.user ?? null;
    if (!u || u.is_anonymous) {
      setIsAdmin(false);
      return;
    }
    const admin = await checkIsAdmin(u.id);
    setIsAdmin(admin);
  }, []);

  const refreshAuth = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const current = await getSession();
      setSession(current);
      await syncAdminStatus(current);
    } finally {
      setLoading(false);
    }
  }, [syncAdminStatus]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return;
    }
    let mounted = true;

    getSession()
      .then(async (current) => {
        if (!mounted) return;
        setSession(current);
        await syncAdminStatus(current);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    const unsubscribe = onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      void syncAdminStatus(nextSession);
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [syncAdminStatus]);

  const ensureAnonymousSession = useCallback(async (): Promise<User> => {
    const current = await getSession();
    if (current?.user) {
      setSession(current);
      return current.user;
    }
    const user = await signInAnonymously();
    const updated = await getSession();
    setSession(updated);
    setIsAdmin(false);
    return user;
  }, []);

  const loginAdmin = useCallback(async (email: string, password: string): Promise<User> => {
    const user = await signInAdmin(email, password);
    const updated = await getSession();
    setSession(updated);
    setIsAdmin(true);
    return user;
  }, []);

  const logout = useCallback(async () => {
    await signOut();
    setSession(null);
    setIsAdmin(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      session,
      isAnonymous: Boolean(session?.user?.is_anonymous),
      isAdmin,
      loading,
      ensureAnonymousSession,
      loginAdmin,
      logout,
      refreshAuth,
    }),
    [session, isAdmin, loading, ensureAnonymousSession, loginAdmin, logout, refreshAuth],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
