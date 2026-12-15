# profile

Linked sign-in providers (#6): `components/linked-providers.tsx` lists
sign-in methods on the Profile tab and unlinks a provider behind a
confirmation, wired through `api/identities.ts` (generated client) with
en/ar copy in `locales/`. Provider sign-in itself is #4/#5; until it
lands the link entry says so honestly and the server verifier fails
closed. The last-method unlink guard is enforced server-side.
