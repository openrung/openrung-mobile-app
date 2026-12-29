/** The ladder of the app icon (assets/icon/openrung-mark.svg), lighting up once from below. */
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { G, Rect } from 'react-native-svg';

import { palette } from '../theme';

/** One entry per rung, from below. */
const STEPS = [
  { top: 145, height: 59, rung: 162 },
  { top: 94, height: 47, rung: 111 },
  { top: 52, height: 38, rung: 60 },
];
const LIT = STEPS.length;

export interface LadderLogoProps {
  /** Reduce Motion: lit from the start. */
  still: boolean;
}

/** Memoized: a new render in the middle would hand the views stale values. */
export const LadderLogo = React.memo(function LadderLogoComponent({
  still,
}: LadderLogoProps): React.JSX.Element {
  /** How many steps are lit. */
  const light = useRef(new Animated.Value(still ? LIT : 0)).current;

  useEffect(() => {
    const play = Animated.timing(light, {
      toValue: LIT,
      duration: still ? 0 : 900,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    play.start();
    return () => play.stop();
  }, [light, still]);

  return (
    <View style={styles.logo} pointerEvents="none" aria-hidden>
      {STEPS.map((_, index) => (
        <Step key={index} index={index} color={palette.borderDim} />
      ))}
      {STEPS.map((_, index) => (
        <Animated.View
          key={index}
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: light.interpolate({
                inputRange: [index, index + 1],
                outputRange: [0, 1],
                extrapolate: 'clamp',
              }),
            },
          ]}
        >
          <Step index={index} color={palette.terminalGreen} />
        </Animated.View>
      ))}
    </View>
  );
});

function Step({ index, color }: { index: number; color: string }): React.JSX.Element {
  const { top, height, rung } = STEPS[index];
  return (
    <Svg style={StyleSheet.absoluteFill} viewBox="76 45 104 166">
      <G transform="rotate(18 128 128)" fill={color}>
        <Rect x={101} y={top} width={13} height={height} rx={3} />
        <Rect x={142} y={top} width={13} height={height} rx={3} />
        <Rect x={101} y={rung} width={54} height={13} rx={3} />
      </G>
    </Svg>
  );
}

const styles = StyleSheet.create({
  logo: {
    alignSelf: 'center',
    width: 104,
    height: 166,
    marginTop: 28,
  },
});
