import { useEffect, useState } from 'react';

export function useSupabaseClient() {
  const [client, setClient] = useState(null);
  const [session, setSession] = useState(undefined);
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
  return { client, session, error };
}
