/**
 * React Native's `Text`, without a fixed `lineHeight` while the app is in Burmese. Burmese stacks
 * marks above and below its letters, so its font needs a taller line than our fixed heights, and
 * what sticks out above the first line is cut off. Without one, the line is as tall as the font asks.
 *
 * Use it for every translated text whose style has a `lineHeight`.
 */
import React from 'react';
import { StyleSheet, Text as NativeText, type TextProps } from 'react-native';

import { useLanguage } from '../i18n';

export function Text({ style, ...props }: TextProps): React.JSX.Element {
  const { language } = useLanguage();
  return (
    <NativeText
      {...props}
      style={
        language === 'my' ? { ...StyleSheet.flatten(style), lineHeight: undefined } : style
      }
    />
  );
}
