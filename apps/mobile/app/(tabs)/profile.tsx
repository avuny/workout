import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import {
  expoSecureTokenStore,
  loadLocalSession,
  signOut,
  type LocalSession,
} from '../../src/features/auth';
import { useLocale, useTranslation } from '../../src/i18n';
import { authErrorMessage } from '../../src/i18n/screen-copy';
import { expoOnboardingStore, resetOnboarding } from '../../src/features/onboarding';
import { DestructiveButton, OutlineButton } from '../../components/ui/kit';
import { KitIcon } from '../../components/ui/kit/icon';
import { Text } from '../../components/ui/text';
import { useTheme } from '../../components/ui/theme';
import { typeStyle } from '../../components/ui/type-scale';
import { LinkedProvidersSection } from '../../src/features/profile';

/**
 * Profile tab. Sign-out is a two-step flow (#8 criterion 8): tapping
 * Sign out only opens the confirmation, which explains what happens
 * to local data before anything is revoked or cleared. Confirming is
 * single-flight, shows an error and stays open on failure, and only
 * navigates to sign-in after sign-out succeeds.
 */
export default function ProfileScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { locale } = useLocale();
  const t = useTranslation();
  // Profile copy resolves through the catalogue (#131); the Arabic
  // entries are the strings that already shipped, carried across
  // unchanged, and 'Show onboarding again' falls back to English
  // visibly until Arabic copy is supplied.
  const copy = {
    title: t('profile.title'),
    verifyEmail: t('profile.verifyEmail'),
    hint: t('profile.hint'),
    signOut: t('profile.signOut'),
    confirmTitle: t('profile.confirmTitle'),
    confirmBody: t('profile.confirmBody'),
    confirmSavedAccount: t('profile.confirmSavedAccount'),
    confirmYes: t('profile.confirmYes'),
    confirmNo: t('profile.confirmNo'),
    signingOut: t('profile.signingOut'),
    error: t('profile.signOutError'),
  };
  const providersCopy = {
    title: t('profile.providers.title'),
    passwordMethod: t('profile.providers.passwordMethod'),
    linkedAs: t('profile.providers.linkedAs'),
    notLinked: t('profile.providers.notLinked'),
    link: t('profile.providers.link'),
    unlink: t('profile.providers.unlink'),
    unlinkConfirmTitle: t('profile.providers.unlinkConfirmTitle'),
    unlinkConfirmBody: t('profile.providers.unlinkConfirmBody'),
    unlinkConfirmYes: t('profile.providers.unlinkConfirmYes'),
    unlinkConfirmNo: t('profile.providers.unlinkConfirmNo'),
    unlinking: t('profile.providers.unlinking'),
    lastMethodHint: t('profile.providers.lastMethodHint'),
    linkUnavailable: t('profile.providers.linkUnavailable'),
    loading: t('profile.providers.loading'),
    loadError: t('profile.providers.loadError'),
    retry: t('profile.providers.retry'),
    errorMessage: (result: { code: string; message: string }) =>
      authErrorMessage(t, result),
    providers: {
      google: t('profile.providers.google'),
      facebook: t('profile.providers.facebook'),
      apple: t('profile.providers.apple'),
    },
  };
  const [session, setSession] = useState<LocalSession | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Synchronous busy flag: a double-tap in the same tick is dropped,
  // not queued behind the first sign-out.
  const signOutInFlight = useRef(false);

  useEffect(() => { loadLocalSession().then(setSession).catch(() => setSession(null)); }, []);
  useEffect(() => {
    expoSecureTokenStore()
      .then((store) => store.get())
      .then(setToken)
      .catch(() => setToken(null));
  }, []);

  async function onConfirmSignOut() {
    if (signOutInFlight.current) return;
    signOutInFlight.current = true;
    setSigningOut(true);
    setError(null);
    try {
      await signOut(await expoSecureTokenStore());
      router.replace('/sign-in');
    } catch {
      // Close only on success: keep the confirmation open with the
      // error shown so the user can retry or stay signed in.
      setError(copy.error);
      setSigningOut(false);
    } finally {
      signOutInFlight.current = false;
    }
  }

  const card = {
    backgroundColor: theme.color.card,
    borderColor: theme.color.border,
    borderWidth: theme.border.hairline,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
  } as const;

  return (
    <ScrollView
      testID="profile-screen"
      style={{ flex: 1, backgroundColor: theme.color.background }}
      contentContainerStyle={{
        paddingHorizontal: theme.spacing.xl,
        paddingTop: theme.spacing.xl,
        paddingBottom: theme.spacing.xxl,
        gap: theme.spacing.lg,
      }}
    >
      {/* The tab titles itself (#65) and now carries the one control the
          owner asked for: a gear that opens Settings (#246). The label is
          the settings title from the catalogue, so the control and the
          screen it opens cannot drift apart. Text glyph, as the
          onboarding row's chevron below: ui/kit/icon is 033's layer and
          carries no settings glyph yet (#247 interface request on #18). */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
        <Text style={{ ...typeStyle('title'), color: theme.color.foreground, flex: 1 }}>
          {copy.title}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('settings.title')}
          onPress={() => router.push('/settings')}
          testID="profile-settings"
          style={{ padding: theme.spacing.xs }}
        >
          <Text style={{ ...typeStyle('section'), color: theme.color.foreground }}>{'⚙'}</Text>
        </Pressable>
      </View>
      {session ? (
        <View testID="profile-identity" style={card}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: theme.color.primaryTint,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <KitIcon name="person-outline" size={22} color={theme.color.primaryText} />
            </View>
            <Text style={{ ...typeStyle('rowTitle'), color: theme.color.foreground, flex: 1 }}>
              {session.username ? `@${session.username} · ` : ''}{session.email}
            </Text>
          </View>
          {!session.emailVerified ? (
            <OutlineButton
              title={copy.verifyEmail}
              onPress={() => router.push('/verify-email')}
              leadingIcon={<KitIcon name="mail-outline" size={18} color={theme.color.primaryText} />}
            />
          ) : null}
        </View>
      ) : null}
      {session ? <LinkedProvidersSection copy={providersCopy} token={token} /> : null}
      {/* The other half of F2 (issue 109): onboarding is shown once, and this is how
          it is reachable again afterwards. The label resolves through the
          catalogue (#131) and falls back to English in Arabic until copy
          is supplied - the fallback is asserted in catalogue.test.ts. */}
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          void (async () => {
            await resetOnboarding(await expoOnboardingStore());
            router.push('/onboarding/train');
          })();
        }}
        style={({ pressed }) => ({
          ...card,
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: 52,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Text style={{ ...typeStyle('link'), color: theme.color.foreground, flex: 1 }}>
          {t('profile.showOnboardingAgain')}
        </Text>
        <Text style={{ ...typeStyle('body'), color: theme.color.mutedForeground }}>
          {locale === 'ar' ? '‹' : '›'}
        </Text>
      </Pressable>
      <Text style={{ ...typeStyle('meta'), color: theme.color.mutedForeground }}>{copy.hint}</Text>
      {confirmingSignOut ? (
        <View testID="profile-sign-out-confirm" style={card}>
          <Text style={{ ...typeStyle('section'), color: theme.color.foreground }}>
            {copy.confirmTitle}
          </Text>
          <Text style={{ ...typeStyle('body'), color: theme.color.mutedForeground }}>
            {copy.confirmBody}
          </Text>
          <Text style={{ ...typeStyle('body'), color: theme.color.mutedForeground }}>
            {copy.confirmSavedAccount}
          </Text>
          {error ? (
            <Text accessibilityRole="alert" style={{ ...typeStyle('meta'), color: theme.color.destructive }}>
              {error}
            </Text>
          ) : null}
          {/* One filled action on the screen, and it is the destructive one:
              confirming is the primary act of this state, staying is demoted
              to outline (spec section 11, point 2). */}
          <DestructiveButton
            title={signingOut ? copy.signingOut : copy.confirmYes}
            disabled={signingOut}
            loading={signingOut}
            onPress={() => void onConfirmSignOut()}
          />
          <OutlineButton
            title={copy.confirmNo}
            disabled={signingOut}
            onPress={() => { setConfirmingSignOut(false); setError(null); }}
          />
        </View>
      ) : (
        <DestructiveButton
          title={copy.signOut}
          onPress={() => { setConfirmingSignOut(true); setError(null); }}
        />
      )}
    </ScrollView>
  );
}
