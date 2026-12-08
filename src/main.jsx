import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App as CapApp } from '@capacitor/app';
import App from './App';
import { AuthProvider } from './lib/auth';
import { isConfigured, isNative } from './lib/supabase';
import { Badge } from './components/ui';
import { setLanguage, getLanguage } from './lib/i18n';
import './styles.css';

// Android hardware back button: go back, or close the app on the first screen
if (isNative) {
  CapApp.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) window.history.back();
    else CapApp.exitApp();
  });
}

function SetupNeeded() {
  return (
    <div className="screen">
      <main className="content center">
        <div className="state">
          <Badge icon="settings" size={96} />
          <h2>Connect Supabase first</h2>
          <p className="muted">
            Copy <b>.env.example</b> to <b>.env</b> and fill in <b>VITE_SUPABASE_URL</b> and <b>VITE_SUPABASE_ANON_KEY</b>,
            then restart <b>npm run dev</b>. See GUIDE.md, step 2.
          </p>
        </div>
      </main>
    </div>
  );
}

// Apply the language chosen in Settings (saved on this device)
setTimeout(() => setLanguage(getLanguage()), 0);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {isConfigured ? (
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    ) : (
      <SetupNeeded />
    )}
  </React.StrictMode>,
);
