import { useRouter } from 'expo-router';
import { LanguageScreen } from '../../src/features/settings';

export default function Screen() {
  const router = useRouter();
  return <LanguageScreen onBack={() => router.back()} />;
}
