import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { browserSessionStore, createAdminClient } from './api/admin-client';
import { SignInScreen } from './features/auth/sign-in-screen';
import { SlidesScreen } from './features/slides/slides-screen';

/**
 * Platform admin shell. Onboarding slides only, for now; catalog, plans and
 * overrides are still stubs.
 *
 * The app talks to apps/platform-server, which has its own admin auth boundary:
 * a signed-out browser gets the sign-in screen, and the API answers 401 to
 * everything else. The API base URL comes from `VITE_ADMIN_API_URL` and defaults
 * to the local platform-server port.
 */
const apiUrl =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_ADMIN_API_URL ??
  'http://127.0.0.1:8788';
const client = createAdminClient({ baseUrl: apiUrl, store: browserSessionStore() });

export const sections = ['slides', 'catalog', 'plans', 'overrides'] as const;

function AdminApp(): React.JSX.Element {
  const [state, setState] = useState<'checking' | 'signed-out' | 'signed-in'>('checking');

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        await client.session();
        if (!cancelled) setState('signed-in');
      } catch {
        if (!cancelled) setState('signed-out');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (state === 'checking') return <p style={{ margin: 24 }}>Checking your session…</p>;
  if (state === 'signed-out') {
    return (
      <SignInScreen
        onSignIn={async (email, password) => {
          await client.signIn(email, password);
          setState('signed-in');
        }}
      />
    );
  }
  return (
    <>
      <button
        type="button"
        onClick={() => void client.signOut().then(() => setState('signed-out'))}
        style={{ margin: 12 }}
      >
        Sign out
      </button>
      <SlidesScreen api={client.slides} />
    </>
  );
}

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(<AdminApp />);
}
