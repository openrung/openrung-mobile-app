/**
 * Home header chip for a relay directory that needs attention: it failed to load, or loaded empty.
 * Tapping it retries. It draws nothing while the directory is fine or still loading; connecting
 * does not depend on it, and the relay count is in the connect panel and the location list.
 */
import React from 'react';
import { Pressable, StyleSheet, StyleProp, Text, ViewStyle } from 'react-native';

import { useStrings } from '../i18n';
import type { DirectoryStatus } from '../model/exitNode';
import { palette, tokens, type } from '../theme';

export interface MapStatusChipProps {
  directoryStatus: DirectoryStatus;
  /** Relays the loaded directory lists, across every location. */
  relayCount: number;
  onRetry: () => void;
  style?: StyleProp<ViewStyle>;
}

export const MapStatusChip = React.memo(function MapStatusChipComponent({
  directoryStatus,
  relayCount,
  onRetry,
  style,
}: MapStatusChipProps): React.JSX.Element | null {
  const s = useStrings();
  const failed = directoryStatus === 'failed';
  if (!failed && !(directoryStatus === 'loaded' && relayCount === 0)) {
    return null;
  }
  return (
    <Pressable
      onPress={onRetry}
      hitSlop={6}
      style={({ pressed }) => [styles.chip, pressed && styles.pressed, style]}
      accessibilityRole="button"
    >
      <Text style={[styles.text, failed && styles.textFailed]}>
        {failed ? s.mapFailed : s.mapNoNodes}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  chip: {
    borderRadius: tokens.radiusSm,
    backgroundColor: palette.chipBackground,
    borderWidth: 1,
    borderColor: tokens.glassBorder,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pressed: {
    opacity: 0.7,
  },
  text: {
    ...type.rowDetail,
    color: palette.bodyText,
  },
  textFailed: {
    color: palette.chipFailedText,
  },
});
