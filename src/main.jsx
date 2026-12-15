import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Keyboard } from '@capacitor/keyboard';
import App from './App';
import { AuthProvider } from './lib/auth';
import { isConfigured, isNative } from './lib/supabase';
import { Badge, UIProvider } from './components/ui';
import { setLanguage, getLanguage } from './lib/i18n';
import './styles.css';

if (isNative) {
  // Android hardware back button: close an open dialog/menu, go back, or leave the app on the first screen
  CapApp.addListener('backButton', ({ canGoBack }) => {
    const overlay = document.querySelector('.overlay');
    if (overlay) { overlay.click(); return; }
    if (canGoBack && !['/', '/home', '/admin'].includes(window.location.pathname)) window.history.back();
    else CapApp.exitApp();
  });
  // Light status bar with dark icons that matches the app header
  StatusBar.setStyle({ style: Style.Light }).catch(() => {});
  StatusBar.setBackgroundColor({ color: '#FFFFFF' }).catch(() => {});
  StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
  // Keep the focused input visible above the on-screen keyboard
  Keyboard.addListener('keyboardDidShow', () => {
    const el = document.activeElement;
    if (el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }).catch?.(() => {});
}

// Offline banner (web + Android): requests fail without internet, so say so clearly
function NetworkBanner() {
  const [online, setOnline] = React.useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  React.useEffect(() => {
    const on = () => setOnline(true); const off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  if (online) return null;
  return (
    <div role="status" style={{ position: 'fixed', top: 'calc(8px + var(--safe-top))', left: '50%', transform: 'translateX(-50%)', zIndex: 200, background: '#8E1F1A', color: '#fff', padding: '8px 14px', borderRadius: 10, fontSize: 13, fontWeight: 600, boxShadow: '0 8px 24px rgba(0,0,0,.2)' }}>
      You are offline. Changes will not be saved until you reconnect.
    </div>
  );
}

function SetupNeeded() {
  return (
    <div className="splash" style={{ padding: 24, textAlign: 'center' }}>
      <Badge icon="settings" size={72} round />
      <h2>Connect Supabase first</h2>
      <p className="muted" style={{ maxWidth: 460 }}>
        Copy <b>.env.example</b> to <b>.env</b> and fill in <b>VITE_SUPABASE_URL</b> and <b>VITE_SUPABASE_ANON_KEY</b>,
        then restart <b>npm run dev</b>. See README.md → Supabase setup.
      </p>
    </div>
  );
}

// Apply the language chosen in Settings (saved on this device)
setTimeout(() => setLanguage(getLanguage()), 0);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <UIProvider>
      <NetworkBanner />
      {isConfigured ? (
        <BrowserRouter>
          <AuthProvider>
            <App />
          </AuthProvider>
        </BrowserRouter>
      ) : (
        <SetupNeeded />
      )}
    </UIProvider>
  </React.StrictMode>,
);

if (isNative) setTimeout(() => SplashScreen.hide().catch(() => {}), 300);
