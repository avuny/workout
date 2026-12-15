/**
 * English copy for the Profile linked-providers section (#6).
 * `ar.ts` carries identical keys (en/ar parity).
 */
export interface LinkedProvidersCopy {
  title: string;
  passwordMethod: string;
  linkedAs: string;
  notLinked: string;
  link: string;
  unlink: string;
  unlinkConfirmTitle: string;
  unlinkConfirmBody: string;
  unlinkConfirmYes: string;
  unlinkConfirmNo: string;
  unlinking: string;
  lastMethodHint: string;
  linkUnavailable: string;
  loading: string;
  loadError: string;
  retry: string;
  providers: Record<'google' | 'facebook' | 'apple', string>;
}

export const linkedProvidersEn: LinkedProvidersCopy = {
  title: 'Sign-in methods',
  passwordMethod: 'Email and password',
  linkedAs: 'Linked as',
  notLinked: 'Not linked',
  link: 'Link',
  unlink: 'Unlink',
  unlinkConfirmTitle: 'Unlink this provider?',
  unlinkConfirmBody:
    'You will no longer be able to sign in with this provider. Your account and local data stay as they are.',
  unlinkConfirmYes: 'Unlink',
  unlinkConfirmNo: 'Keep linked',
  unlinking: 'Unlinking…',
  lastMethodHint: 'This is your last remaining sign-in method, so it cannot be unlinked.',
  linkUnavailable:
    'Provider sign-in is not available yet, so linking cannot start from the app today.',
  loading: 'Loading sign-in methods…',
  loadError: 'Could not load your sign-in methods.',
  retry: 'Retry',
  providers: { google: 'Google', facebook: 'Facebook', apple: 'Apple' },
};
