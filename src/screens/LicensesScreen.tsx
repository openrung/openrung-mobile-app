/**
 * Open-source licenses: the GPL notice with its source offer, the full license texts, and the
 * license of every bundled component.
 */
import React, { useCallback } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenHeader } from '../components/ScreenHeader';
import { RowGroup, SettingRow } from '../components/SettingRow';
import { Text } from '../components/Text';
import { APP_SOURCE_URL } from '../config';
import { useStrings } from '../i18n';
import { edgePadding, layout } from '../layout';
import { components } from '../licenses/notices';
import { palette, type } from '../theme';

export interface LicensesScreenProps {
  onBack: () => void;
  onOpenFullText: () => void;
}

export function LicensesScreen({
  onBack,
  onOpenFullText,
}: LicensesScreenProps): React.JSX.Element {
  const s = useStrings();
  const insets = useSafeAreaInsets();

  const onOpenSource = useCallback(() => {
    Linking.openURL(APP_SOURCE_URL).catch(() => {
      // Ignore: no browser available.
    });
  }, []);

  return (
    <ScrollView style={styles.root} contentContainerStyle={edgePadding(insets, 8)}>
      <View style={[styles.content, layout.column]}>
        <ScreenHeader title={s.licensesTitle} onBack={onBack} />

        <Text style={styles.intro}>{s.licensesIntro}</Text>

        <RowGroup>
          <SettingRow
            title={s.licensesSourceTitle}
            subtitle={APP_SOURCE_URL}
            onPress={onOpenSource}
            external
          />
          <SettingRow
            title={s.licensesFullTextTitle}
            subtitle={s.licensesFullTextSubtitle}
            onPress={onOpenFullText}
          />
        </RowGroup>

        <RowGroup header={s.licensesComponentsHeader}>
          {components.map(entry => (
            <SettingRow key={entry.name} title={entry.name} subtitle={entry.license} />
          ))}
        </RowGroup>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.screen,
  },
  content: {
    gap: 20,
  },
  intro: type.paragraph,
});
