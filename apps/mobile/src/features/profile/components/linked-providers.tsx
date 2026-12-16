import type { IdentityProvider, LinkedIdentitiesResponse } from '@avuny/workout-contracts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  fetchLinkedIdentities,
  unlinkProviderIdentity,
  type IdentitiesResult,
} from '../api/identities';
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
  copy: LinkedProvidersCopy;
  token: string | null;
  api?: LinkedProvidersApi;
}) {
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
        // server error shown (e.g. UNLINK_LAST_METHOD).
        setError(result.message);
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  if (!token) return null;

  return (
    <View>
      <Text>{copy.title}</Text>
      {data === null && !loadFailed ? <Text>{copy.loading}</Text> : null}
      {loadFailed ? (
        <View>
          <Text>{copy.loadError}</Text>
          <Pressable accessibilityRole="button" onPress={() => void load()}>
            <Text>{copy.retry}</Text>
          </Pressable>
        </View>
      ) : null}
      {data ? (
        <View>
          {data.hasPassword ? <Text>{copy.passwordMethod}</Text> : null}
          {PROVIDERS.map((provider) => {
            const linked = data.identities.find((i) => i.provider === provider);
            const isLastMethod = linked !== undefined && data.signInMethodCount <= 1;
            return (
              <View key={provider}>
                <Text>{copy.providers[provider]}</Text>
                {linked ? (
                  <Text>{`${copy.linkedAs} ${linked.email}`}</Text>
                ) : (
                  <Text>{copy.notLinked}</Text>
                )}
                {linked && isLastMethod ? <Text>{copy.lastMethodHint}</Text> : null}
                {linked && !isLastMethod && confirming !== provider ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => { setConfirming(provider); setError(null); }}
                  >
                    <Text>{copy.unlink}</Text>
                  </Pressable>
                ) : null}
                {!linked ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setLinkNotice(true)}
                  >
                    <Text>{copy.link}</Text>
                  </Pressable>
                ) : null}
                {confirming === provider ? (
                  <View>
                    <Text>{copy.unlinkConfirmTitle}</Text>
                    <Text>{copy.unlinkConfirmBody}</Text>
                    {error ? <Text>{error}</Text> : null}
                    <Pressable
                      accessibilityRole="button"
                      disabled={busy}
                      onPress={() => void onConfirmUnlink(provider)}
                    >
                      <Text>{busy ? copy.unlinking : copy.unlinkConfirmYes}</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      disabled={busy}
                      onPress={() => { setConfirming(null); setError(null); }}
                    >
                      <Text>{copy.unlinkConfirmNo}</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            );
          })}
          {linkNotice ? <Text>{copy.linkUnavailable}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}
