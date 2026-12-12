import { useState, type FormEvent } from 'react';

/**
 * Admin sign-in. This is the only screen the admin app shows without a session:
 * the API rejects everything else with 401, so a signed-out browser has nothing
 * to look at here.
 */
export function SignInScreen(props: {
  onSignIn: (email: string, password: string) => Promise<void>;
}): React.JSX.Element {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await props.onSignIn(email, password);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={{ maxWidth: 420, margin: '80px auto', fontFamily: 'system-ui, sans-serif' }}>
      <h1>Platform admin</h1>
      <p style={{ color: '#555', fontSize: 14 }}>
        Admin accounts are separate from the mobile app. Sign in with the account your
        deploy seeded.
      </p>
      <form onSubmit={(event) => void submit(event)}>
        <label style={{ display: 'block' }}>
          Email
          <input
            required
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            style={{ display: 'block', width: '100%' }}
          />
        </label>
        <label style={{ display: 'block', marginTop: 8 }}>
          Password
          <input
            required
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            style={{ display: 'block', width: '100%' }}
          />
        </label>
        {error ? (
          <p role="alert" style={{ color: '#b00020' }}>
            {error}
          </p>
        ) : null}
        <button type="submit" disabled={busy || email.trim() === '' || password === ''} style={{ marginTop: 8 }}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}
