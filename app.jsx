import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { monthKey, localDate } from './lib/utils.js';
import { DataProvider } from './src/api/queries.jsx';
import BudgetPage from './pages/budget/BudgetPage.jsx';
import SpendPage from './pages/spend/SpendPage.jsx';
import CategoriesPage from './pages/categories/CategoriesPage.jsx';
import { householdFor } from './src/api/supabase.js';

function App({ onSignOut }) {
  const [route, setRoute] = useState(location.hash || '#budget');
  const [selectedMonth, setMonth] = useState(() => monthKey(localDate()));
  useEffect(() => {
    const onHash = () => {
      setRoute(location.hash || '#budget');
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const active = ['#spend', '#categories'].includes(route) ? route : '#budget';
  return (
    <>
      <header>
        <div className="bar">
          <div className="brand">
            <b>€</b>Every Euro
          </div>
          <nav>
            {[
              ['#budget', 'Budget'],
              ['#spend', 'Spend'],
              ['#categories', 'Categories'],
            ].map(([href, label]) => (
              <a key={href} href={href} aria-current={active === href ? 'page' : undefined}>
                {label}
              </a>
            ))}
          </nav>
          {onSignOut && <button onClick={onSignOut}>Sign out</button>}
        </div>
      </header>
      <main id="page">
        {active === '#spend' ? (
          <SpendPage />
        ) : active === '#categories' ? (
          <CategoriesPage />
        ) : (
          <BudgetPage selectedMonth={selectedMonth} setMonth={setMonth} />
        )}
      </main>
      <footer>
        {onSignOut ? 'Connected to Supabase' : 'Demo budget · Changes reset when you refresh.'}
      </footer>
    </>
  );
}
function Login({ client }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function signIn(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const { error } = await client.auth.signInWithPassword({
        email: form.get('email'),
        password: form.get('password'),
      });
      if (error) throw error;
    } catch {
      setError('Could not sign in. Check your email and password.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main style={{ maxWidth: '35rem', paddingTop: '3rem' }}>
      <h1>Every Euro</h1>
      <p>Sign in to your budget.</p>
      <form className="panel" onSubmit={signIn}>
        <label>
          Email
          <input name="email" type="email" autoComplete="username" required />
        </label>
        <label>
          Password
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        <button className="primary" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        {error && <p role="alert">{error}</p>}
      </form>
    </main>
  );
}

function ConnectedApp() {
  const [client, setClient] = useState(null);
  const [session, setSession] = useState(undefined);
  const [household, setHousehold] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let alive = true,
      subscription;
    async function connect() {
      try {
        const response = await fetch('/api/supabase-config');
        if (!response.ok)
          throw new Error('Supabase is not configured. Check the deployment settings.');
        const { url, publishableKey } = await response.json();
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
          script.onload = resolve;
          script.onerror = reject;
          document.head.appendChild(script);
        });
        if (!alive) return;
        const supabase = window.supabase.createClient(url, publishableKey);
        subscription = supabase.auth.onAuthStateChange((_event, next) => {
          if (alive) setSession(next);
        }).data.subscription;
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (alive) {
          setClient(supabase);
          setSession(data.session);
        }
      } catch (e) {
        if (alive) setError(e.message || 'Could not connect to Supabase.');
      }
    }
    connect();
    return () => {
      alive = false;
      subscription?.unsubscribe();
    };
  }, []);
  const userId = session?.user?.id;
  useEffect(() => {
    let alive = true;
    setHousehold(null);
    if (client && userId) {
      setError('');
      householdFor(client, userId).then(
        (id) => {
          if (alive) setHousehold(id);
        },
        (e) => {
          if (alive) setError(e.message);
        },
      );
    }
    return () => {
      alive = false;
    };
  }, [client, userId]);
  async function signOut() {
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) setError('Could not sign out. Try again.');
  }
  if (error)
    return (
      <main>
        <p role="alert">{error}</p>
        {session && <button onClick={signOut}>Sign out</button>}
      </main>
    );
  if (!client || session === undefined)
    return (
      <main>
        <p>Connecting to Supabase…</p>
      </main>
    );
  if (!session) return <Login client={client} />;
  if (!household)
    return (
      <main>
        <p>Loading household…</p>
      </main>
    );
  return (
    <DataProvider
      key={`${session.user.id}:${household}`}
      client={client}
      household={household}
      userId={session.user.id}
    >
      <App onSignOut={signOut} />
    </DataProvider>
  );
}

const demo = new URLSearchParams(location.search).get('demo') === 'true';
createRoot(document.getElementById('root')).render(
  demo ? (
    <DataProvider>
      <App />
    </DataProvider>
  ) : (
    <ConnectedApp />
  ),
);
