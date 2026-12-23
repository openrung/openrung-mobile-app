/**
 * The install-source accessor (src/native/OpenRungInstallSource.ts): only the Android native
 * module can report a Play install, a failed lookup reads as 'unknown' (never as an install no
 * store owns) and is retried, and every other platform uses its pinned update URL.
 */
import { NativeModules, Platform } from 'react-native';

type Accessor = typeof import('../../src/native/OpenRungInstallSource');

const originalOs = Platform.OS;

/** Loads a fresh copy of the accessor, which reads the native module once, at import. */
function load(os: string, isPlayInstall?: jest.Mock): Accessor {
  Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
  const modules = NativeModules as Record<string, unknown>;
  modules.OpenRungInstallSource =
    isPlayInstall === undefined
      ? undefined
      : { isPlayInstall, openPlayListing: jest.fn(async () => {}) };
  let accessor: Accessor | undefined;
  jest.isolateModules(() => {
    accessor = require('../../src/native/OpenRungInstallSource');
  });
  return accessor!;
}

afterEach(() => {
  Object.defineProperty(Platform, 'OS', { value: originalOs, configurable: true });
  delete (NativeModules as Record<string, unknown>).OpenRungInstallSource;
});

describe('installSource', () => {
  it('keeps a definite Android answer for the session', async () => {
    const play = jest.fn(async () => true);
    const playAccessor = load('android', play);
    await expect(playAccessor.installSource()).resolves.toBe('play');
    await expect(playAccessor.installSource()).resolves.toBe('play');
    expect(play).toHaveBeenCalledTimes(1);

    await expect(load('android', jest.fn(async () => false)).installSource()).resolves.toBe(
      'default',
    );
  });

  it('reads a failed lookup as unknown and asks again next time', async () => {
    const native = jest
      .fn()
      .mockRejectedValueOnce(new Error('lookup failed'))
      .mockResolvedValueOnce('yes')
      .mockResolvedValueOnce(true);
    const { installSource } = load('android', native);

    await expect(installSource()).resolves.toBe('unknown');
    await expect(installSource()).resolves.toBe('unknown'); // malformed answer
    await expect(installSource()).resolves.toBe('play');
    expect(native).toHaveBeenCalledTimes(3);
  });

  it('is unknown on Android without the module', async () => {
    await expect(load('android').installSource()).resolves.toBe('unknown');
  });

  it('uses the pinned update URL off Android without asking native', async () => {
    const native = jest.fn(async () => true);
    await expect(load('ios', native).installSource()).resolves.toBe('default');
    await expect(load('web', native).installSource()).resolves.toBe('default');
    expect(native).not.toHaveBeenCalled();
  });
});

describe('openPlayListing', () => {
  it('rejects without the module', async () => {
    await expect(load('android').openPlayListing()).rejects.toThrow();
  });
});
