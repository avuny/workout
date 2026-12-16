import { Text, View } from 'react-native';

import { useTranslation } from '../../i18n/use-translation';

/** Entry-guard loading label from the string catalogue (#131). */
export function CatalogueLoading() {
  const t = useTranslation();
  return (
    <View>
      <Text>{t('common.loading')}</Text>
    </View>
  );
}
