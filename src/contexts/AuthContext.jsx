import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { ADMIN_RESET_PATH, isAuthorizedAdmin } from '../lib/constants';
import {
  clearAllMemberCaches,
  readMemberCache,
  writeMemberCache,
} from '../lib/memberCache';

const AuthContext = createContext(null);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

  const fetchProfileById = useCallback(async (userId, withRetry = true) => {
    if (!userId || !isSupabaseConfigured) {
      setProfile(null);
      setProfileError(null);
      setProfileLoading(false);
      return null;
    }

    // 1. Offline-first instant hydration from local device cache
    const cachedProfile = readMemberCache(userId)?.profile || null;
    if (cachedProfile) {
      setProfile(cachedProfile);
      setProfileError(null);
    }

    // 2. If completely offline and we have a cached profile, keep user inside their PWA seamlessly
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      if (cachedProfile) {
        setProfileLoading(false);
        return cachedProfile;
      }
      setProfileLoading(false);
      setProfileError(
        'أنت غير متصل بالإنترنت حالياً. اتصل بالإنترنت أول مرة لتحميل بيانات حسابك وحفظها محلياً.'
      );
      return null;
    }

    if (!cachedProfile) {
      setProfileLoading(true);
    }
    setProfileError(null);

    const maxAttempts = withRetry ? 3 : 1;
    let lastError = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        lastError = error;
        if (attempt < maxAttempts) {
          await sleep(450 * attempt);
          continue;
        }
      } else if (data) {
        setProfile(data);
        setProfileError(null);
        setProfileLoading(false);
        writeMemberCache(userId, { profile: data });
        return data;
      } else if (attempt < maxAttempts) {
        // Allow handle_new_user() trigger a moment on first signup
        await sleep(500 * attempt);
      }
    }

    // If network hiccuped but we already have a cached profile, keep it instead of kicking user out!
    if (cachedProfile) {
      setProfile(cachedProfile);
      setProfileError(null);
      setProfileLoading(false);
      return cachedProfile;
    }

    setProfile(null);
    setProfileError(
      lastError?.message || 'تعذر تحميل ملف الحساب. يرجى التحديث والمحاولة مجدداً.'
    );
    setProfileLoading(false);
    return null;
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthReady(true);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        const activeSession = data?.session ?? null;
        setSession(activeSession);
        if (activeSession?.user?.id) {
          const cachedProf = readMemberCache(activeSession.user.id)?.profile;
          if (cachedProf) {
            setProfile(cachedProf);
          }
        }
        setAuthReady(true);
      })
      .catch(() => {
        if (!mounted) return;
        setSession(null);
        setAuthReady(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
      }
      setSession(nextSession ?? null);
      if (!nextSession) {
        setProfile(null);
        setProfileError(null);
        setProfileLoading(false);
      }
      setAuthReady(true);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Hydrate profile outside onAuthStateChange callback to avoid Supabase v2 auth lock contention
  useEffect(() => {
    const userId = session?.user?.id;
    if (!authReady) return;
    if (!userId) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }
    fetchProfileById(userId, true);
  }, [authReady, session?.user?.id, fetchProfileById]);

  const refreshProfile = useCallback(async () => {
    const userId = session?.user?.id;
    if (!userId) return null;
    return fetchProfileById(userId, false);
  }, [session?.user?.id, fetchProfileById]);

  const updateLocalProfile = useCallback((patch) => {
    setProfile((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      writeMemberCache(prev.id, { profile: next });
      return next;
    });
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) {
      throw error;
    }
  }, []);

  const signInWithPassword = useCallback(async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) {
      throw error;
    }
    return data;
  }, []);

  const sendPasswordResetEmail = useCallback(async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      {
        redirectTo: `${window.location.origin}${ADMIN_RESET_PATH}`,
      }
    );
    if (error) {
      throw error;
    }
  }, []);

  const updatePassword = useCallback(async (newPassword) => {
    const { data, error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (error) {
      throw error;
    }
    setIsPasswordRecovery(false);
    return data;
  }, []);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    try {
      sessionStorage.clear();
      clearAllMemberCaches();
      if (typeof caches !== 'undefined') {
        await caches.delete('g12-member-data-cache');
      }
    } catch {
      // Ignore cache cleanup errors in restricted browsers
    }
    setSession(null);
    setProfile(null);
    setProfileError(null);
    setIsPasswordRecovery(false);
  }, []);

  const isAdmin = useMemo(() => isAuthorizedAdmin(profile), [profile]);
  const isApproved = useMemo(
    () => Boolean(profile && (profile.status === 'approved' || isAdmin)),
    [profile, isAdmin]
  );

  const loading = !authReady || (Boolean(session?.user) && profileLoading && !profile);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading,
      profileLoading,
      profileError,
      isAdmin,
      isApproved,
      isPasswordRecovery,
      signInWithGoogle,
      signInWithPassword,
      sendPasswordResetEmail,
      updatePassword,
      clearPasswordRecovery,
      signOut,
      refreshProfile,
      updateLocalProfile,
    }),
    [
      session,
      profile,
      loading,
      profileLoading,
      profileError,
      isAdmin,
      isApproved,
      isPasswordRecovery,
      signInWithGoogle,
      signInWithPassword,
      sendPasswordResetEmail,
      updatePassword,
      clearPasswordRecovery,
      signOut,
      refreshProfile,
      updateLocalProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
