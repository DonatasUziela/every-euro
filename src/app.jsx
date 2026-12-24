import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { monthKey, localDate } from './lib/utils.js';
import { DataProvider } from './api/queries.jsx';
import Login from './Login.jsx';
import BudgetPage from './pages/budget/BudgetPage.jsx';
import YearlyPlansPage from './pages/yearly/YearlyPlansPage.jsx';
import SpendPage from './pages/spend/SpendPage.jsx';
import { householdFor } from './api/supabase.js';
import { useSupabaseClient } from './api/supabase-client/useSupabaseClient.js';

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
  const active =
    route === '#yearly'
      ? '#yearly'
      : route === '#spend' || route === '#spend/unassigned'
        ? '#spend'
        : '#budget';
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
              ['#yearly', 'Yearly plans'],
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
        {active === '#yearly' ? (
          <YearlyPlansPage initialYear={Number(selectedMonth.slice(0, 4))} />
        ) : active === '#spend' ? (
          <SpendPage
            key={`${route}:${selectedMonth}`}
            selectedMonth={selectedMonth}
            setMonth={setMonth}
            reviewMonth={route === '#spend/unassigned' ? selectedMonth : null}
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
