'use client';

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { type User, type Session, type AuthError } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { Profile } from '../types';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  initialized: boolean;
  signIn: (email: string, password: string) => Promise<{ error: AuthError | null }>;
  signUp: (
    email: string,
    password: string,
    userData: {
      username: string;
      full_name: string;
      role: 'admin' | 'shopkeeper';
    }
  ) => Promise<{ error: AuthError | null }>;
  signOut: () => Promise<void>;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    return typeof message === 'string' ? message : JSON.stringify(message);
  }
  return typeof error === 'string' ? error : 'Unknown error';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [initialized, setInitialized] = useState(false);

  const mountedRef = useRef(true);
  const refreshingRef = useRef(false);

  const createProfileFromAuthUser = async (authUser: User) => {
    const metadata = authUser.user_metadata ?? {};

    const payload = {
      id: authUser.id,
      username:
        typeof metadata.username === 'string' && metadata.username.trim()
          ? metadata.username
          : authUser.email?.split('@')[0] || authUser.id.slice(0, 8),
      full_name:
        typeof metadata.full_name === 'string' && metadata.full_name.trim()
          ? metadata.full_name
          : authUser.email?.split('@')[0] || 'User',
      role:
        metadata.role === 'admin' || metadata.role === 'shopkeeper'
          ? metadata.role
          : 'shopkeeper',
      email: authUser.email ?? null,
      is_active: true,
    };

    const { data, error } = await supabase
      .from('profiles')
      .insert(payload)
      .select('*')
      .single();

    if (error) throw error;
    return data as Profile;
  };

  const syncProfile = async (authUser: User) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', authUser.id)
      .maybeSingle();

    if (error) throw error;

    if (data) {
      if (mountedRef.current) setProfile(data as Profile);
      return;
    }

    const createdProfile = await createProfileFromAuthUser(authUser);
    if (mountedRef.current) setProfile(createdProfile);
  };

  const syncSession = async (options?: { showLoading?: boolean }) => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;

    const showLoading = options?.showLoading ?? false;
    if (showLoading && mountedRef.current) setLoading(true);

    try {
      const { data } = await supabase.auth.getSession();
      const currentSession = data.session;

      if (!mountedRef.current) return;

      setSession(currentSession);
      setUser(currentSession?.user ?? null);

      if (currentSession?.user) {
        await syncProfile(currentSession.user);
      } else {
        setProfile(null);
      }
    } catch (error: unknown) {
      console.error('Error syncing auth session:', getErrorMessage(error));
      if (mountedRef.current) {
        setUser(null);
        setSession(null);
        setProfile(null);
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
        setInitialized(true);
      }
      refreshingRef.current = false;
    }
  };

  useEffect(() => {
    mountedRef.current = true;

    void syncSession({ showLoading: true });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, currentSession) => {
      if (!mountedRef.current) return;

      setLoading(true);

      try {
        setSession(currentSession);
        setUser(currentSession?.user ?? null);

        if (currentSession?.user) {
          await syncProfile(currentSession.user);
        } else {
          setProfile(null);
        }
      } catch (error: unknown) {
        console.error('Error handling auth state change:', getErrorMessage(error));
        if (mountedRef.current) {
          setUser(null);
          setSession(null);
          setProfile(null);
        }
      } finally {
        if (mountedRef.current) {
          setLoading(false);
          setInitialized(true);
        }
      }
    });

    const handleFocus = () => {
      if (document.visibilityState === 'visible') {
        void syncSession({ showLoading: true });
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleFocus);

    return () => {
      mountedRef.current = false;
      subscription.unsubscribe();
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleFocus);
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error };
  };

  const signUp = async (
    email: string,
    password: string,
    userData: {
      username: string;
      full_name: string;
      role: 'admin' | 'shopkeeper';
    }
  ) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username: userData.username,
          full_name: userData.full_name,
          role: userData.role,
        },
      },
    });

    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    if (!mountedRef.current) return;

    setUser(null);
    setSession(null);
    setProfile(null);
    setLoading(false);
    setInitialized(true);
  };

  const value: AuthContextType = {
    user,
    session,
    profile,
    loading,
    initialized,
    signIn,
    signUp,
    signOut,
    isAdmin: profile?.role === 'admin',
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  return context;
}