import React from 'react';
import { StyleSheet, Text as NativeText, type TextStyle } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { Text } from '../../src/components/Text';
import { LanguageProvider, SUPPORTED_TAGS } from '../../src/i18n';
import { setLanguageTag } from '../../src/state/store';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}) },
}));

const styles = StyleSheet.create({
  detail: { fontSize: 13, lineHeight: 18 },
  failed: { color: 'red' },
});

let tree: ReactTestRenderer;

beforeEach(async () => {
  await act(async () => {
    tree = create(
      <LanguageProvider>
        <Text style={[styles.detail, styles.failed]} numberOfLines={2}>
          text
        </Text>
      </LanguageProvider>,
    );
  });
});

afterEach(async () => {
  await act(async () => tree.unmount());
});

async function styleIn(tag: string): Promise<TextStyle> {
  await act(async () => setLanguageTag(tag));
  const text = tree.root.findByType(NativeText);
  expect(text.props).toMatchObject({ numberOfLines: 2, children: 'text' });
  return StyleSheet.flatten(text.props.style);
}

it('leaves the line height to the font in Burmese only, and keeps the rest of the style', async () => {
  for (const tag of SUPPORTED_TAGS) {
    expect(await styleIn(tag)).toEqual({
      fontSize: 13,
      color: 'red',
      lineHeight: tag === 'my' ? undefined : 18,
    });
  }
});

it('follows a language change while mounted', async () => {
  expect((await styleIn('my')).lineHeight).toBeUndefined();
  expect((await styleIn('en')).lineHeight).toBe(18);
});
