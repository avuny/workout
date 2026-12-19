import { useRouter } from 'expo-router';
import { UnitsScreen } from '../../src/features/settings';

export default function Screen() {
  const router = useRouter();
  return <UnitsScreen onBack={() => router.back()} />;
}
