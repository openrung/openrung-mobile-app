/**
 * Language choice. Every language is listed under its own name first: someone facing an app in a
 * script they cannot read has to be able to find theirs.
 */
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenHeader } from '../components/ScreenHeader';
import { RowGroup, SettingRow } from '../components/SettingRow';
import { languageOptions, useLanguage } from '../i18n';
import { edgePadding, layout } from '../layout';
import { palette } from '../theme';

export interface LanguageScreenProps {
  onBack: () => void;
}

export function LanguageScreen({ onBack }: LanguageScreenProps): React.JSX.Element {
  const { strings: s, languageTag, setLanguage } = useLanguage();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView style={styles.root} contentContainerStyle={edgePadding(insets, 8)}>
      <View style={[styles.content, layout.column]}>
        <ScreenHeader title={s.languageSettingTitle} onBack={onBack} />
        <RowGroup>
          {languageOptions.map(option => {
            const localized = option.label(s);
            const title = option.nativeName ?? localized;
            return (
              <SettingRow
                key={option.tag === '' ? 'system' : option.tag}
                title={title}
                subtitle={localized !== title ? localized : undefined}
                selected={option.tag === languageTag}
                onPress={() => setLanguage(option.tag)}
              />
            );
          })}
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
    gap: 16,
  },
});
