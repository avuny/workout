import type { IdentityProvider, LinkedIdentitiesResponse } from '@avuny/workout-contracts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { OutlineButton } from '../../ui/kit';
import { KitIcon } from '../../ui/kit/icon';
import { Text } from '../../ui/text';
import { useTheme } from '../../ui/theme';
import { typeStyle } from '../../ui/type-scale';
import {
  fetchLinkedIdentities,
  unlinkProviderIdentity,
  type IdentitiesResult,
} from '../../../src/features/profile/api/identities';
import type { LinkedProvidersCopy } from '@avuny/workout-contracts';

const PROVIDERS: IdentityProvider[] = ['google', 'facebook', 'apple'];

export interface LinkedProvidersApi {
  load: (token: string) => Promise<IdentitiesResult>;
  unlink: (token: string, provider: IdentityProvider) => Promise<IdentitiesResult>;
}

const defaultApi: LinkedProvidersApi = {
  load: (token) => fetchLinkedIdentities(token),
  unlink: (token, provider) => unlinkProviderIdentity(token, provider),
};

/**
 * Profile linked-providers section (#6): lists sign-in methods, unlinks
 * a provider behind a confirmation (server error surfaced, section
 * stays open on failure), and says honestly that provider sign-in is
 * not available yet — the link entry cannot start an OAuth flow until
 * #4 lands, so it never pretends to. The last-method guard is enforced
 * by the server; the hint here is cosmetic.
 */
export function LinkedProvidersSection({
  copy,
  token,
  api = defaultApi,
}: {
  copy: LinkedProvidersCopy & {
    /** Resolves an api failure to catalogue copy (#131); the raw English message is never rendered. */
    errorMessage: (result: { code: string; message: string }) => string;
  };
  token: string | null;
  api?: LinkedProvidersApi;
}) {
  const theme = useTheme();
  const [data, setData] = useState<LinkedIdentitiesResponse | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [confirming, setConfirming] = useState<IdentityProvider | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkNotice, setLinkNotice] = useState(false);
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    if (!token) return;
    setLoadFailed(false);
    const result = await api.load(token);
    if (result.ok) setData(result.data);
    else setLoadFailed(true);
  }, [api, token]);

  useEffect(() => { void load(); }, [load]);

  async function onConfirmUnlink(provider: IdentityProvider) {
    if (!token || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await api.unlink(token, provider);
      if (result.ok) {
        setData(result.data);
        setConfirming(null);
      } else {
        // Close only on success: keep the confirmation open with the
        // server error shown (e.g. UNLINK_LAST_METHOD), resolved
        // through the catalogue by the container (#131).
        setError(copy.errorMessage(result));
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  if (!token) return null;

  const card = {
    backgroundColor: theme.color.card,
    borderColor: theme.color.border,
    borderWidth: theme.border.hairline,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
  } as const;
  const row = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    minHeight: 52,
  } as const;
  const brandIcon = (provider: IdentityProvider) => (
    <KitIcon
      name={provider === 'google' ? 'logo-google' : provider === 'apple' ? 'logo-apple' : 'logo-facebook'}
      size={22}
      color={theme.color.foreground}
    />
  );

  return (
    <View testID="linked-providers" style={card}>
      <Text style={{ ...typeStyle('section'), color: theme.color.foreground }}>{copy.title}</Text>
      {data === null && !loadFailed ? (
        <Text style={{ ...typeStyle('body'), color: theme.color.mutedForeground }}>{copy.loading}</Text>
      ) : null}
      {loadFailed ? (
        <View style={{ gap: theme.spacing.md }}>
          <Text style={{ ...typeStyle('body'), color: theme.color.destructive }}>{copy.loadError}</Text>
          <OutlineButton title={copy.retry} onPress={() => void load()} />
        </View>
      ) : null}
      {data ? (
        <View style={{ gap: theme.spacing.sm }}>
          {data.hasPassword ? (
            <View style={row}>
              <KitIcon name="lock-closed-outline" size={22} color={theme.color.mutedForeground} />
              <Text style={{ ...typeStyle('body'), color: theme.color.foreground, flex: 1 }}>
                {copy.passwordMethod}
              </Text>
            </View>
          ) : null}
          {PROVIDERS.map((provider) => {
            const linked = data.identities.find((i) => i.provider === provider);
            const isLastMethod = linked !== undefined && data.signInMethodCount <= 1;
            return (
              <View key={provider} style={{ gap: theme.spacing.sm }}>
                <View style={row}>
                  {brandIcon(provider)}
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ ...typeStyle('label'), color: theme.color.foreground }}>
                      {copy.providers[provider]}
                    </Text>
                    <Text style={{ ...typeStyle('meta'), color: theme.color.mutedForeground }}>
                      {linked ? `${copy.linkedAs} ${linked.email}` : copy.notLinked}
                    </Text>
                  </View>
                  {linked && !isLastMethod && confirming !== provider ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => { setConfirming(provider); setError(null); }}
                      style={{ paddingVertical: theme.spacing.sm, paddingHorizontal: theme.spacing.md }}
                    >
                      <Text style={{ ...typeStyle('link'), color: theme.color.destructive }}>{copy.unlink}</Text>
                    </Pressable>
                  ) : null}
                  {!linked ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setLinkNotice(true)}
                      style={{ paddingVertical: theme.spacing.sm, paddingHorizontal: theme.spacing.md }}
                    >
                      <Text style={{ ...typeStyle('link'), color: theme.color.primaryText }}>{copy.link}</Text>
                    </Pressable>
                  ) : null}
                </View>
                {linked && isLastMethod ? (
                  <Text style={{ ...typeStyle('meta'), color: theme.color.mutedForeground }}>
                    {copy.lastMethodHint}
                  </Text>
                ) : null}
                {confirming === provider ? (
                  <View style={{ gap: theme.spacing.md, paddingVertical: theme.spacing.sm }}>
                    <Text style={{ ...typeStyle('section'), color: theme.color.foreground }}>
                      {copy.unlinkConfirmTitle}
                    </Text>
                    <Text style={{ ...typeStyle('body'), color: theme.color.mutedForeground }}>
                      {copy.unlinkConfirmBody}
                    </Text>
                    {error ? (
                      <Text accessibilityRole="alert" style={{ ...typeStyle('meta'), color: theme.color.destructive }}>
                        {error}
                      </Text>
                    ) : null}
                    {/* Section 11 point 2: Sign out below is the screen's
                        only filled/tinted control, so the confirm-yes is
                        demoted to a destructive text link even in this
                        confirmation state; Cancel keeps the outline. */}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ disabled: busy, busy }}
                      disabled={busy}
                      onPress={() => void onConfirmUnlink(provider)}
                      testID="unlink-confirm-yes"
                      style={({ pressed }) => ({
                        minHeight: 44,
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: pressed || busy ? 0.6 : 1,
                      })}
                    >
                      <Text style={{ ...typeStyle('link'), color: theme.color.destructive }}>
                        {busy ? copy.unlinking : copy.unlinkConfirmYes}
                      </Text>
                    </Pressable>
                    <OutlineButton
                      title={copy.unlinkConfirmNo}
                      disabled={busy}
                      onPress={() => { setConfirming(null); setError(null); }}
                    />
                  </View>
                ) : null}
              </View>
            );
          })}
          {linkNotice ? (
            <Text style={{ ...typeStyle('meta'), color: theme.color.mutedForeground }}>
              {copy.linkUnavailable}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
