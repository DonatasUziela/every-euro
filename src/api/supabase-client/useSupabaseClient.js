import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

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
        if (!alive) return;
        const supabase = createClient(url, publishableKey);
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
