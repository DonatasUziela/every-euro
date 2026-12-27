import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { isDemoMode, useRouting } from './features/routing.ts';
import { DataProvider } from './api/provider.jsx';
import Login from './Login.jsx';
import BudgetPage from './pages/budget/BudgetPage.jsx';
import YearlyPlansPage from './pages/yearly/YearlyPlansPage.jsx';
import SpendPage from './pages/spend/SpendPage.jsx';
import { householdFor } from './api/supabase.js';
import { useSupabaseClient } from './api/supabase-client/useSupabaseClient.js';

function App({ onSignOut }) {
  const { navigation, isYearly, isSpend, pageKey, year, envelopeFilter, selectedMonth, setMonth } =
    useRouting();
  return (
    <>
      <header>
        <div className="bar">
          <div className="brand">
            <b>€</b>Every Euro
          </div>
          <nav>
            {navigation.map(({ href, label, active }) => (
              <a key={href} href={href} aria-current={active ? 'page' : undefined}>
                {label}
              </a>
            ))}
          </nav>
          {onSignOut && <button onClick={onSignOut}>Sign out</button>}
        </div>
      </header>
      <main id="page">
        {isYearly ? (
          <YearlyPlansPage key={pageKey} year={year} />
        ) : isSpend ? (
          <SpendPage
            key={pageKey}
            selectedMonth={selectedMonth}
            setMonth={setMonth}
            initialEnvelopeFilter={envelopeFilter}
          />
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
function ConnectedApp() {
  const { client, session, error: connectionError } = useSupabaseClient();
  const [household, setHousehold] = useState(null);
  const [error, setError] = useState('');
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
  if (connectionError || error)
    return (
      <main>
        <p role="alert">{connectionError || error}</p>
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

createRoot(document.getElementById('root')).render(
  isDemoMode() ? (
    <DataProvider>
      <App />
    </DataProvider>
  ) : (
    <ConnectedApp />
  ),
);
