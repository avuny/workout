import { View } from 'react-native';

import { useTranslation } from '../../i18n/use-translation';
import { Text } from '../../../components/ui/text';
import { useTheme } from '../../../components/ui/theme';

/**
 * Composition only: the entry guard's loading state (#131). The route
 * (`app/index.tsx`) mounts this while the session, guest and onboarding
 * checks are pending; route files take no `useTranslation`
 * (apps/mobile/AGENTS.md, Layout), so the catalogue read lives here.
 * Copy is `common.loading`, which already ships in both locales, and
 * the themed `Text` paints the theme foreground — the hard-coded
 * English react-native `Text` it replaces rendered platform black in
 * both schemes and English inside the Arabic layout.
 */
export function EntryLoading() {
  const t = useTranslation();
  const theme = useTheme();
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.color.background,
      }}
    >
      <Text variant="body">{t('common.loading')}</Text>
    </View>
  );
}
