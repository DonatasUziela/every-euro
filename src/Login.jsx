import React, { useState } from 'react';

export default function Login({ client }) {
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
