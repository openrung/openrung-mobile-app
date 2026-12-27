import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Animated, StyleSheet } from 'react-native';

import { LadderLogo } from '../../src/components/LadderLogo';

it.each([
  [true, [1, 1, 1]],
  [false, [0, 0, 0]],
])('starts lit only with Reduce Motion (%s)', async (still, lit) => {
  const timing = jest.spyOn(Animated, 'timing').mockReturnValue({
    start: jest.fn(),
    stop: jest.fn(),
    reset: jest.fn(),
  });
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<LadderLogo still={still} />);
  });
  const opacities = tree.root
    .findAll(node => typeof node.type === 'string')
    .map(node => StyleSheet.flatten(node.props.style)?.opacity)
    .filter(value => value != null);
  expect(opacities).toEqual(lit);
  await ReactTestRenderer.act(async () => tree.unmount());
  timing.mockRestore();
});
