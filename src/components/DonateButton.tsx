/** The home screen's Donate button: a heart in the top corner, with light breathing out behind it. */
import React, { createContext, useContext, useEffect, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { useStrings } from '../i18n';
import { useReduceMotion } from '../reduceMotion';
import { palette } from '../theme';
import { HeartIcon } from './Icons';
import { EXTERNAL_LINK_ROLE } from './SettingRow';

/**
 * Whether the home screen is in view: it stays mounted under the other tabs and the pushed
 * screens. A context, because a prop would push an update through the whole native tab controller.
 */
export const HomeInView = createContext(true);

const TARGET = 44;
const DISC = 40;
/** Ends at the edge of a phone's screen, so nothing is cut off. */
const GLOW = 80;

/** Memoized: a new render in the middle of a breath could show the light at rest for a frame. */
export const DonateButton = React.memo(function DonateButtonComponent({
  onPress,
}: {
  onPress: () => void;
}): React.JSX.Element {
  const s = useStrings();
  const inView = useContext(HomeInView);
  const reduceMotion = useReduceMotion();
  /** 0 is the full light, which is also how it stands still; 1 is the dimmest. */
  const breath = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) {
      breath.setValue(0);
      return undefined;
    }
    if (!inView) {
      return undefined;
    }
    const to = (toValue: number) =>
      Animated.timing(breath, {
        toValue,
        duration: 1800,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      });
    // A sequence, not one timing that goes out and back: react-native-web plays a loop of a single
    // native-driver timing only once.
    const loop = Animated.loop(Animated.sequence([to(1), to(0)]));
    loop.start();
    return () => loop.stop();
  }, [breath, inView, reduceMotion]);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.target, pressed && styles.pressed]}
      accessibilityRole={Platform.OS === 'ios' ? 'button' : EXTERNAL_LINK_ROLE}
      accessibilityLabel={s.donateTitle}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.glow,
          {
            opacity: breath.interpolate({ inputRange: [0, 1], outputRange: [1, 0.45] }),
            transform: [
              { scale: breath.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] }) },
            ],
          },
        ]}
      >
        {/* Drawn, because Android has no colored shadows. */}
        <Svg width={GLOW} height={GLOW}>
          <Defs>
            {/* Falls off from the rim of the disc, which is halfway out and hides the middle. */}
            <RadialGradient id="donate-glow" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={palette.terminalGreen} stopOpacity="0.7" />
              <Stop offset="0.5" stopColor={palette.terminalGreen} stopOpacity="0.55" />
              <Stop offset="0.65" stopColor={palette.terminalGreen} stopOpacity="0.25" />
              <Stop offset="0.82" stopColor={palette.terminalGreen} stopOpacity="0.07" />
              <Stop offset="1" stopColor={palette.terminalGreen} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx={GLOW / 2} cy={GLOW / 2} r={GLOW / 2} fill="url(#donate-glow)" />
        </Svg>
      </Animated.View>
      <View style={styles.disc}>
        <HeartIcon color={palette.terminalGreen} fill={palette.terminalGreen} size={24} />
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  target: {
    width: TARGET,
    height: TARGET,
    // Takes about the height of the wordmark's line; the disc, not the target, ends at the edge.
    marginVertical: -6,
    marginEnd: (DISC - TARGET) / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  glow: {
    position: 'absolute',
    left: (TARGET - GLOW) / 2,
    top: (TARGET - GLOW) / 2,
  },
  disc: {
    width: DISC,
    height: DISC,
    borderRadius: DISC / 2,
    borderWidth: 1.5,
    borderColor: palette.terminalGreen,
    backgroundColor: palette.fabBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
