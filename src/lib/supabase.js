import { createClient } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isConfigured = Boolean(url && key && !url.includes('YOUR-PROJECT-REF'));

export const supabase = isConfigured
  ? createClient(url, key, {
      auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

// true inside the Android APK, false in a normal browser
export const isNative = Capacitor.isNativePlatform();

// Google sends Android users back to the app through this link (see scripts/patch-android.mjs)
export const NATIVE_REDIRECT = 'com.careerpath.app://login-callback';

// Address used in confirmation / password-reset emails
export const siteUrl = () =>
  isNative ? import.meta.env.VITE_SITE_URL || 'https://example.com' : window.location.origin;
