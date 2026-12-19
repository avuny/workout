import { useRouter } from 'expo-router';
import { ThemeScreen } from '../../src/features/settings';

export default function Screen() {
  const router = useRouter();
  return <ThemeScreen onBack={() => router.back()} />;
}
