/**
 * Confetti that falls down the whole screen once and is gone. The screen that shows it draws its
 * content on top, so the words stay readable.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, StyleSheet, View } from 'react-native';

import { palette } from '../theme';

const COLORS = [palette.terminalGreen, palette.bodyText, palette.dimText, palette.terminalGreen];
/** Longer than any piece, turned any way: how far outside the screen a fall starts and ends. */
const MARGIN = 20;

const COUNT = 48;

/** Looks random and is the same every time: a number from `min` to `max` for each piece and seed. */
function pick(index: number, seed: number, min: number, max: number): number {
  const noise = Math.sin(index * 12.9898 + seed * 78.233) * 43758.5453;
  return min + (noise - Math.floor(noise)) * (max - min);
}

const PIECES = Array.from({ length: COUNT }, (_, index) => ({
  color: COLORS[index % COLORS.length],
  // The golden ratio puts each piece far from the ones before it, so no part of the screen is bare.
  left: `${((index * 0.618034) % 1) * 100}%` as const,
  width: pick(index, 1, 6, 9),
  height: pick(index, 2, 9, 14),
  at: ((index + pick(index, 3, 0, 1)) / COUNT) * 1300,
  duration: pick(index, 4, 2300, 3600),
  /** How far it drifts to either side, starting to the left or to the right. */
  sway: pick(index, 5, 10, 28) * (index % 2 ? 1 : -1),
  /** Degrees over the whole fall: around its middle, and head over heels. */
  spin: pick(index, 6, 180, 540) * (index % 3 ? 1 : -1),
  flip: pick(index, 7, 540, 1260),
}));
const END = Math.max(...PIECES.map(({ at, duration }) => at + duration));

/** The native driver only draws straight lines between the values it is given. */
const SWAY_STEPS = Array.from({ length: 25 }, (_, index) => index / 24);

/** One clock in milliseconds drives every piece. */
function fall(clock: Animated.Value, height: number) {
  return PIECES.map(({ at, duration, sway, spin, flip }) => {
    const over = (outputRange: number[] | string[], steps = [0, 1]) =>
      clock.interpolate({
        inputRange: steps.map(step => at + step * duration),
        outputRange,
        extrapolate: 'clamp',
      });
    return [
      { translateY: over([-MARGIN, height + MARGIN]) },
      {
        translateX: over(
          SWAY_STEPS.map(step => sway * Math.sin(step * 3 * Math.PI)),
          SWAY_STEPS,
        ),
      },
      { rotateZ: over(['0deg', `${spin}deg`]) },
      { rotateX: over(['0deg', `${flip}deg`]) },
    ];
  });
}

/** Memoized: a new render in the middle would hand the views stale values. */
export const Confetti = React.memo(function ConfettiComponent(): React.JSX.Element | null {
  const clock = useRef(new Animated.Value(0)).current;
  const [moving] = useState(() => {
    // The longer side, so that a fall also ends below the screen after the device is turned.
    const { width, height } = Dimensions.get('window');
    return fall(clock, Math.max(width, height));
  });
  const [isOver, setIsOver] = useState(false);

  useEffect(() => {
    const play = Animated.timing(clock, {
      toValue: END,
      duration: END,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    play.start(({ finished }) => finished && setIsOver(true));
    return () => play.stop();
  }, [clock]);

  if (isOver) {
    return null;
  }
  return (
    <View style={styles.screen} pointerEvents="none" aria-hidden>
      {PIECES.map(({ color, left, width, height }, index) => (
        <Animated.View
          key={index}
          style={[
            styles.piece,
            { left, width, height, backgroundColor: color, transform: moving[index] },
          ]}
        />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  screen: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  piece: {
    position: 'absolute',
    top: 0,
    borderRadius: 1.5,
  },
});
