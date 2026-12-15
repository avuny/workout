import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { browserSessionStore, createAdminClient } from './api/admin-client';
import { SignInScreen } from './features/auth/sign-in-screen';
import { AuditScreen } from './features/audit/audit-screen';
import { CatalogScreen } from './features/catalog/catalog-screen';
import { OverridesScreen } from './features/overrides/overrides-screen';
import { PlansScreen } from './features/plans/plans-screen';
import { SlidesScreen } from './features/slides/slides-screen';

/**
 * Platform admin shell. Onboarding slides, the exercise catalog, the audit
 * trail, plans/limits and per-user overrides.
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

export const sections = ['slides', 'catalog', 'audit', 'plans', 'overrides'] as const;

function AdminApp(): React.JSX.Element {
  const [state, setState] = useState<'checking' | 'signed-out' | 'signed-in'>('checking');
  const [section, setSection] = useState<'slides' | 'catalog' | 'audit' | 'plans' | 'overrides'>('slides');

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
      <nav style={{ margin: 12, display: 'flex', gap: 8 }}>
        <button type="button" disabled={section === 'slides'} onClick={() => setSection('slides')}>
          Onboarding slides
        </button>
        <button type="button" disabled={section === 'catalog'} onClick={() => setSection('catalog')}>
          Exercise catalog
        </button>
        <button type="button" disabled={section === 'audit'} onClick={() => setSection('audit')}>
          Audit trail
        </button>
        <button type="button" disabled={section === 'plans'} onClick={() => setSection('plans')}>
          Plans and limits
        </button>
        <button
          type="button"
          disabled={section === 'overrides'}
          onClick={() => setSection('overrides')}
        >
          User overrides
        </button>
      </nav>
      {section === 'slides' ? <SlidesScreen api={client.slides} /> : null}
      {section === 'catalog' ? <CatalogScreen api={client.catalog} /> : null}
      {section === 'audit' ? <AuditScreen api={client.audit} /> : null}
      {section === 'plans' ? <PlansScreen api={client.plans} /> : null}
      {section === 'overrides' ? (
        <OverridesScreen api={client.overrides} plansApi={client.plans} />
      ) : null}
    </>
  );
}

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(<AdminApp />);
}
