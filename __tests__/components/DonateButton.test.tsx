import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { AccessibilityInfo, Animated, StyleSheet } from 'react-native';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(), removeItem: jest.fn() },
}));

import { DonateButton, HomeInView } from '../../src/components/DonateButton';

const loop = { start: jest.fn(), stop: jest.fn(), reset: jest.fn() };
const isReduceMotionEnabled = AccessibilityInfo.isReduceMotionEnabled as jest.Mock;
let tree: ReactTestRenderer.ReactTestRenderer;

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Animated, 'loop').mockReturnValue(loop as unknown as Animated.CompositeAnimation);
});
afterEach(async () => {
  await ReactTestRenderer.act(async () => tree.unmount());
});

const onPress = jest.fn();
const render = (inView: boolean) => (
  <HomeInView value={inView}>
    <DonateButton onPress={onPress} />
  </HomeInView>
);

it('glows only while the home screen is in view', async () => {
  isReduceMotionEnabled.mockResolvedValue(false);
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(render(true));
  });
  expect(loop.start).toHaveBeenCalledTimes(1);
  await ReactTestRenderer.act(async () => tree.update(render(false)));
  expect(loop.stop).toHaveBeenCalledTimes(1);
  await ReactTestRenderer.act(async () => tree.update(render(true)));
  expect(loop.start).toHaveBeenCalledTimes(2);
});

it('stands still with Reduce Motion, also before the system has answered', async () => {
  let answer!: (enabled: boolean) => void;
  isReduceMotionEnabled.mockReturnValue(new Promise(resolve => (answer = resolve)));
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(render(true));
  });
  expect(loop.start).not.toHaveBeenCalled();
  await ReactTestRenderer.act(async () => answer(true));
  expect(loop.start).not.toHaveBeenCalled();
});

it('is a labelled button of at least 44 points', async () => {
  isReduceMotionEnabled.mockResolvedValue(true);
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(render(true));
  });
  const [button] = tree.root.findAll(node => node.props.accessibilityLabel === 'Donate');
  expect(button.props.accessibilityRole).toBe('button');
  const style = StyleSheet.flatten(
    typeof button.props.style === 'function' ? button.props.style({ pressed: false }) : button.props.style,
  );
  expect(style).toMatchObject({ width: 44, height: 44 });
  button.props.onPress();
  expect(onPress).toHaveBeenCalledTimes(1);
});

it('stops when Reduce Motion is turned on', async () => {
  isReduceMotionEnabled.mockResolvedValue(false);
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(render(true));
  });
  const [, changed] = (AccessibilityInfo.addEventListener as jest.Mock).mock.calls.find(
    ([event]) => event === 'reduceMotionChanged',
  )!;
  await ReactTestRenderer.act(async () => changed(true));
  expect(loop.stop).toHaveBeenCalledTimes(1);
});
