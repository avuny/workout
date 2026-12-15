/**
 * English copy for the Profile sign-out flow (#8 criterion 8).
 * `ar.ts` carries identical keys (en/ar parity). The rest of the auth
 * screens have no Arabic strings yet; this flow is localised first
 * because it explains a data consequence before confirming.
 */
export interface ProfileSignOutCopy {
  title: string;
  verifyEmail: string;
  hint: string;
  signOut: string;
  confirmTitle: string;
  confirmBody: string;
  confirmSavedAccount: string;
  confirmYes: string;
  confirmNo: string;
  signingOut: string;
  error: string;
}

export const profileSignOutEn: ProfileSignOutCopy = {
  title: 'Profile',
  verifyEmail: 'Verify email',
  hint: 'Signing out keeps your local data on this device.',
  signOut: 'Sign out',
  confirmTitle: 'Sign out?',
  confirmBody:
    'Signing out ends this session on this device. Your workouts, templates and exercises stay saved on this device — sign back in with the same account to see them again. Nothing is deleted.',
  confirmSavedAccount:
    'Your email or username may stay listed on the sign-in screen for quicker sign-in; you can remove it there.',
  confirmYes: 'Sign out',
  confirmNo: 'Stay signed in',
  signingOut: 'Signing out…',
  error: 'Sign-out did not finish. You are still signed in — try again.',
};
