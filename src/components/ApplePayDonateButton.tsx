/**
 * Stand-in for the platforms without Apple Pay, which never open the donate screen. The button
 * needs a file of its own because react-native-web has no `requireNativeComponent`.
 */
import type { ApplePayDonateButtonProps } from './ApplePayDonateButton.ios';

export function ApplePayDonateButton(_props: ApplePayDonateButtonProps): null {
  return null;
}
