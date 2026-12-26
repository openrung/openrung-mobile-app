import React from 'react';
import type { Platform } from 'react-native';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}) },
}));

async function externalRowRole(os: typeof Platform.OS): Promise<string> {
  let role = '';
  await jest.isolateModulesAsync(async () => {
    require('react-native').Platform.OS = os;
    const { SettingRow } = require('../../src/components/SettingRow');
    role = (SettingRow({ title: 'FAQ', external: true, onPress: jest.fn() }) as React.ReactElement<{
      accessibilityRole: string;
    }>).props.accessibilityRole;
  });
  return role;
}

// react-native-web ignores Enter on role="link" unless the element is a real <a href>.
it('makes a row that opens the browser a button on desktop and a link on mobile', async () => {
  expect(await externalRowRole('web')).toBe('button');
  expect(await externalRowRole('ios')).toBe('link');
  expect(await externalRowRole('android')).toBe('link');
});
