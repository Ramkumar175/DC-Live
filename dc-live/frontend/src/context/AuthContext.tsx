import React, { createContext, useContext, useEffect, useState } from 'react';
import { User } from '@supabase/supabase-js';
import { isSupabaseClientConfigured, supabase } from '../config/supabase';
import { api } from '../services/api';
import { UserProfile } from '../types';

interface AuthContextValue {
  supabaseUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  supabaseConfigured: boolean;
  error: string | null;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  demoAutoLogin: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [supabaseUser, setSupabaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseClientConfigured);
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = async () => {
    try {
      const { user } = await api.getMe();
      setProfile(user);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load user profile');
      setProfile(null);
    }
  };

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    void supabase.auth.getSession().then(async ({ data }) => {
      const user = data.session?.user ?? null;
      setSupabaseUser(user);
      if (user) {
        await fetchProfile();
      }
      setLoading(false);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const user = session?.user ?? null;
      setSupabaseUser(user);
      if (user) {
        await fetchProfile();
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      subscription.subscription.unsubscribe();
    };
  }, []);

  const signInWithEmail = async (email: string, password: string) => {
    if (!supabase) throw new Error('Supabase Auth is not configured.');
    setError(null);
    const { error: authErr } = await supabase.auth.signInWithPassword({ email, password });
    if (authErr) throw authErr;
  };

  const registerWithEmail = async (email: string, password: string) => {
    if (!supabase) throw new Error('Supabase Auth is not configured.');
    setError(null);
    const { error: authErr } = await supabase.auth.signUp({ email, password });
    if (authErr) throw authErr;
  };

  const signInWithGoogle = async () => {
    if (!supabase) throw new Error('Supabase Auth is not configured.');
    setError(null);
    const { error: authErr } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (authErr) throw authErr;
  };

  const demoAutoLogin = async () => {
    if (!supabase) throw new Error('Supabase Auth is not configured.');
    setError(null);
    const { email, password } = await api.demoLogin();
    const { error: authErr } = await supabase.auth.signInWithPassword({ email, password });
    if (authErr) throw authErr;
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        supabaseUser,
        profile,
        loading,
        supabaseConfigured: isSupabaseClientConfigured,
        error,
        signInWithEmail,
        registerWithEmail,
        signInWithGoogle,
        demoAutoLogin,
        signOut,
        refreshProfile: fetchProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
