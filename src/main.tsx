import { StrictMode, useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import LandingPage from './components/LandingPage.tsx';
import { supabase } from './lib/supabase.ts';
import { Loader2 } from 'lucide-react';
import './index.css';
import { LanguageProvider } from './contexts/LanguageContext';

// Routing: "/" and the public legal pages show the public landing content;
// anything else is the app itself. Logged-in users on "/" go straight to the app.
const path = window.location.pathname;
const publicPaths = ['/', '/privacy', '/terms', '/disclaimer', '/contact'];

function Root() {
  if (publicPaths.includes(path)) {
    return path === '/' ? <LandingGate /> : <LandingPage standalone={path} />;
  }
  if (path === '/login') {
    return <LoginPageOnly />;
  }
  return <App />;
}

// "/login" opens the existing login page; a logged-in user goes straight to the app.
function LoginPageOnly() {
  const [checking, setChecking] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      setLoggedIn(!!data.session);
      setChecking(false);
    })();
  }, []);

  if (checking) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 flex items-center justify-center">
        <Loader2 className="animate-spin text-emerald-500" size={48} />
      </div>
    );
  }

  return loggedIn ? <App /> : <App />;
}

// On "/", logged-in users skip straight to the app; visitors see the landing page.
function LandingGate() {
  const [checking, setChecking] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      setLoggedIn(!!data.session);
      setChecking(false);
    })();
  }, []);

  if (checking) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 flex items-center justify-center">
        <Loader2 className="animate-spin text-emerald-500" size={48} />
      </div>
    );
  }

  return loggedIn ? <App /> : <LandingPage />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <Root />
    </LanguageProvider>
  </StrictMode>
);
