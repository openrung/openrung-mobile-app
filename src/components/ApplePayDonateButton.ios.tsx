/** Apple's own "Donate with Apple Pay" button, which picks its label by the phone's language. */
import React from 'react';
import { requireNativeComponent, StyleSheet, View, type ViewProps } from 'react-native';

import { tokens } from '../theme';

export interface ApplePayDonateButtonProps {
  onPress: () => void;
}

const NativeButton = requireNativeComponent<
  ViewProps & ApplePayDonateButtonProps & { cornerRadius: number }
>('OpenRungDonateButton');

export function ApplePayDonateButton({ onPress }: ApplePayDonateButtonProps): React.JSX.Element {
  return (
    <View style={styles.backing}>
      <NativeButton
        style={styles.button}
        cornerRadius={tokens.radiusMd}
        onPress={onPress}
        // React Native wraps the button and passes on its label, but not that it is a button.
        accessibilityRole="button"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // The button's own color and shape, for the moment that iOS takes to draw it.
  backing: {
    borderRadius: tokens.radiusMd,
    backgroundColor: 'white',
  },
  button: {
    height: 52,
  },
});
