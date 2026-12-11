import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { expoSecureTokenStore, loadLocalSession, signOut, type LocalSession } from '../../src/features/auth/session';

export default function ProfileScreen() {
  const router = useRouter();
  const [session, setSession] = useState<LocalSession | null>(null);
  useEffect(() => { loadLocalSession().then(setSession).catch(() => setSession(null)); }, []);
  async function onSignOut() {
    await signOut(await expoSecureTokenStore());
    router.replace('/sign-in');
  }
  return (
    <View>
      <Text>Profile</Text>
      {session ? <Text>{session.username ? `@${session.username} · ` : ''}{session.email}</Text> : null}
      {session && !session.emailVerified ? (
        <Pressable accessibilityRole="button" onPress={() => router.push('/verify-email')}>
          <Text>Verify email</Text>
        </Pressable>
      ) : null}
      <Text>Signing out keeps your local data on this device.</Text>
      <Pressable accessibilityRole="button" onPress={onSignOut}><Text>Sign out</Text></Pressable>
    </View>
  );
}
