/**
 * The over-the-air bundle courier (src/native/OpenRungOta.ts): it forwards to the native module,
 * never throws, and does nothing on a build without the module. The module is read once at
 * import, so each case loads a fresh copy.
 */
import { NativeModules } from 'react-native';

type OtaModule = typeof import('../../src/native/OpenRungOta');

const nativeModules = NativeModules as Record<string, unknown>;

function load(native: Record<string, jest.Mock> | undefined): OtaModule {
  if (native === undefined) {
    delete nativeModules.OpenRungOta;
  } else {
    nativeModules.OpenRungOta = native;
  }
  let loaded: OtaModule | undefined;
  jest.isolateModules(() => {
    loaded = require('../../src/native/OpenRungOta');
  });
  return loaded as OtaModule;
}

afterEach(() => {
  delete nativeModules.OpenRungOta;
});

describe('with the native module', () => {
  it('hands the offer list to native verbatim', async () => {
    const offer = jest.fn().mockResolvedValue({ action: 'none', seq: 0, errorKind: '' });
    const ota = load({ offer });
    await ota.offerOtaBundles('[{"payload_b64":"AA==","sig":"x"}]');
    expect(offer).toHaveBeenCalledWith('[{"payload_b64":"AA==","sig":"x"}]');
  });

  it('reports a healthy start', async () => {
    const markHealthy = jest.fn().mockResolvedValue(null);
    await load({ markHealthy }).markOtaHealthy();
    expect(markHealthy).toHaveBeenCalledTimes(1);
  });

  it('reads the status and rejects malformed sequence numbers', async () => {
    const getStatus = jest
      .fn()
      .mockResolvedValueOnce({ build: '1.1.0+23', runningSeq: 3, pendingSeq: null, canaryEnabled: true })
      .mockResolvedValueOnce({ build: '1.1.0+23', runningSeq: '3', pendingSeq: 2.5, canaryEnabled: 'yes' })
      .mockResolvedValueOnce({ runningSeq: 3 })
      .mockResolvedValueOnce(null);
    const ota = load({ getStatus });
    expect(await ota.otaStatus()).toEqual({
      build: '1.1.0+23',
      runningSeq: 3,
      pendingSeq: null,
      canaryEnabled: true,
    });
    expect(await ota.otaStatus()).toEqual({
      build: '1.1.0+23',
      runningSeq: null,
      pendingSeq: null,
      canaryEnabled: false,
    });
    expect(await ota.otaStatus()).toBeNull();
    expect(await ota.otaStatus()).toBeNull();
  });

  it('returns the stored preview switch', async () => {
    const setCanaryEnabled = jest.fn().mockResolvedValueOnce(true).mockResolvedValueOnce('true');
    const ota = load({ setCanaryEnabled });
    expect(await ota.setOtaCanaryEnabled(true)).toBe(true);
    expect(setCanaryEnabled).toHaveBeenCalledWith(true);
    expect(await ota.setOtaCanaryEnabled(true)).toBeNull();
  });

  it('never throws when native rejects', async () => {
    const failing = jest.fn().mockRejectedValue(new Error('native failure'));
    const ota = load({
      offer: failing,
      markHealthy: failing,
      getStatus: failing,
      setCanaryEnabled: failing,
    });
    await expect(ota.offerOtaBundles('[]')).resolves.toBeUndefined();
    await expect(ota.markOtaHealthy()).resolves.toBeUndefined();
    await expect(ota.otaStatus()).resolves.toBeNull();
    await expect(ota.setOtaCanaryEnabled(false)).resolves.toBeNull();
  });
});

describe('without the native module', () => {
  it('does nothing', async () => {
    const ota = load(undefined);
    await expect(ota.offerOtaBundles('[]')).resolves.toBeUndefined();
    await expect(ota.markOtaHealthy()).resolves.toBeUndefined();
    await expect(ota.otaStatus()).resolves.toBeNull();
    await expect(ota.setOtaCanaryEnabled(true)).resolves.toBeNull();
  });
});
