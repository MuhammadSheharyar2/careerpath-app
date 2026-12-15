import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { supabase, isNative, NATIVE_REDIRECT } from './supabase';

const AuthContext = createContext(null);
const CHILD_KEY = 'careerpath.activeChild';

const readChild = () => {
  try { return localStorage.getItem(CHILD_KEY); } catch { return null; }
};

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [profileFor, setProfileFor] = useState(null); // user id the profile was loaded for
  const [profileError, setProfileError] = useState(null);
  const [kids, setKids] = useState([]);
  const [activeChildId, setActiveChildId] = useState(readChild);
  const [loading, setLoading] = useState(true);
  const [recovering, setRecovering] = useState(false); // opened a password-reset link

  const loadProfile = useCallback(async (s) => {
    if (!s) { setProfile(null); setKids([]); setProfileFor(null); return; }
    setProfileError(null);
    const { data, error } = await supabase.from('profiles').select('*').eq('id', s.user.id).maybeSingle();
    if (error) setProfileError(error.message);
    setProfile(data || null);
    if (data?.role === 'parent') {
      const { data: links } = await supabase
        .from('parent_links')
        .select('student:profiles!parent_links_student_id_fkey(id, full_name, email)')
        .eq('parent_id', data.id);
      setKids((links || []).map((l) => l.student).filter(Boolean));
    } else {
      setKids([]);
    }
    setProfileFor(s.user.id);
  }, []);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      setSession(data.session);
      await loadProfile(data.session);
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      if (['SIGNED_IN', 'SIGNED_OUT', 'USER_UPDATED'].includes(event)) setTimeout(() => loadProfile(s), 0);
    });

    // Android: Google login comes back to the app through the deep link
    let handle;
    if (isNative) {
      CapApp.addListener('appUrlOpen', async ({ url }) => {
        if (!url.startsWith(NATIVE_REDIRECT)) return;
        const code = new URL(url).searchParams.get('code');
        if (code) await supabase.auth.exchangeCodeForSession(code);
        try { await Browser.close(); } catch { /* not supported on Android */ }
      }).then((h) => { handle = h; });
    }

    return () => { alive = false; sub.subscription.unsubscribe(); handle?.remove(); };
  }, [loadProfile]);

  const signInWithGoogle = async () => {
    if (isNative) {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: NATIVE_REDIRECT, skipBrowserRedirect: true },
      });
      if (error) throw error;
      await Browser.open({ url: data.url });
    } else {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/home` },
      });
      if (error) throw error;
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    try { localStorage.removeItem(CHILD_KEY); } catch { /* ignore */ }
    setActiveChildId(null);
  };

  const setActiveChild = (id) => {
    setActiveChildId(id);
    try { localStorage.setItem(CHILD_KEY, id); } catch { /* ignore */ }
  };

  const activeChild = kids.find((k) => k.id === activeChildId) || kids[0] || null;
  const studentId =
    profile?.role === 'student' ? profile.id : profile?.role === 'parent' ? activeChild?.id || null : null;

  const value = {
    session,
    user: session?.user || null,
    profile,
    profileReady: !session || profileFor === session.user.id,
    profileError,
    loading,
    recovering,
    endRecovery: () => setRecovering(false),
    kids,
    activeChild,
    setActiveChild,
    studentId,
    refresh: () => loadProfile(session),
    signInWithGoogle,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
