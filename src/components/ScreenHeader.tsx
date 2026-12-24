/** Header of the screens pushed over the tabs: a back button and the title. */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useStrings } from '../i18n';
import { palette, tokens, type } from '../theme';
import { BackIcon } from './Icons';

export interface ScreenHeaderProps {
  title: string;
  onBack: () => void;
}

export function ScreenHeader({ title, onBack }: ScreenHeaderProps): React.JSX.Element {
  const s = useStrings();
  return (
    <View style={styles.row}>
      <Pressable
        onPress={onBack}
        style={({ pressed }) => [styles.backButton, pressed && styles.backButtonPressed]}
        accessibilityRole="button"
        accessibilityLabel={s.backContentDescription}
      >
        <BackIcon color={palette.terminalGreen} size={24} strokeWidth={2.2} />
      </Pressable>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    // The arrow, not its touch target, lines up with the content below.
    marginStart: -12,
  },
  backButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.radiusMd,
  },
  backButtonPressed: {
    backgroundColor: tokens.rowPressed,
  },
  title: {
    ...type.headline,
    flex: 1,
  },
});
