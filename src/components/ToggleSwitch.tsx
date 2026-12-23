/** On/off switch for a settings row: a knob on a track, the same drawing on every platform. */
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { palette } from '../theme';

export interface ToggleSwitchProps {
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  /** What the switch controls, for screen readers: the title of its row. */
  label: string;
}

export function ToggleSwitch({
  value,
  onChange,
  disabled = false,
  label,
}: ToggleSwitchProps): React.JSX.Element {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      disabled={disabled}
      hitSlop={10}
      style={[styles.track, value && styles.trackOn, disabled && styles.disabled]}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
    >
      <View style={[styles.knob, value && styles.knobOn]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: 48,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: palette.dimText,
    justifyContent: 'center',
    paddingHorizontal: 3.5,
  },
  trackOn: {
    alignItems: 'flex-end',
    borderColor: palette.terminalGreen,
    backgroundColor: palette.terminalGreen,
  },
  disabled: {
    opacity: 0.45,
  },
  knob: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: palette.dimText,
  },
  knobOn: {
    backgroundColor: palette.onGreenText,
  },
});
