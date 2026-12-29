import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Animated } from 'react-native';

import { Confetti } from '../../src/components/Confetti';

it('falls once and is gone', async () => {
  const start = jest.fn();
  const timing = jest.spyOn(Animated, 'timing').mockReturnValue({
    start,
    stop: jest.fn(),
    reset: jest.fn(),
  });
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<Confetti />);
  });
  await ReactTestRenderer.act(async () => tree.update(<Confetti />));
  expect(start).toHaveBeenCalledTimes(1);
  expect(tree.root.findAllByType(Animated.View).length).toBeGreaterThan(0);
  // It covers the whole screen, Back button included.
  expect(tree.root.findAll(node => node.props.pointerEvents === 'none')).not.toHaveLength(0);

  await ReactTestRenderer.act(async () => start.mock.calls[0][0]({ finished: true }));
  expect(tree.toJSON()).toBeNull();
  expect(start).toHaveBeenCalledTimes(1);
  await ReactTestRenderer.act(async () => tree.unmount());
  timing.mockRestore();
});
