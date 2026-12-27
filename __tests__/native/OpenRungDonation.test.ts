import { NativeModules } from 'react-native';

type Donation = typeof import('../../src/native/OpenRungDonation');

const modules = NativeModules as Record<string, unknown>;

/** Loads a fresh copy of the wrapper, which reads the native module once, at import. */
function load(nativeModule?: { canDonate?: jest.Mock; donate?: jest.Mock }): Donation {
  modules.OpenRungDonation = nativeModule;
  let donation: Donation | undefined;
  jest.isolateModules(() => {
    donation = require('../../src/native/OpenRungDonation');
  });
  return donation!;
}

function placeDevice(timeZone: string): void {
  jest
    .spyOn(Intl, 'DateTimeFormat')
    .mockImplementation(
      () => ({ resolvedOptions: () => ({ timeZone }) } as unknown as Intl.DateTimeFormat),
    );
}

beforeEach(() => placeDevice('Europe/Berlin'));

afterEach(() => {
  jest.restoreAllMocks();
  delete modules.OpenRungDonation;
});

describe('canDonateWithApplePay', () => {
  it.each([true, false])('follows the native answer: %s', async answer => {
    const { canDonateWithApplePay } = load({ canDonate: jest.fn(async () => answer) });
    await expect(canDonateWithApplePay()).resolves.toBe(answer);
  });

  it.each(['Asia/Shanghai', 'Asia/Tehran'])('is false in %s', async timeZone => {
    placeDevice(timeZone);
    const { canDonateWithApplePay } = load({ canDonate: jest.fn(async () => true) });
    await expect(canDonateWithApplePay()).resolves.toBe(false);
  });

  it('is false without the native module', async () => {
    await expect(load().canDonateWithApplePay()).resolves.toBe(false);
  });
});

describe('donateWithApplePay', () => {
  it('hands over the amount and label, and returns the outcome', async () => {
    const donate = jest.fn(async () => 'paid');
    const { donateWithApplePay } = load({ donate });
    await expect(donateWithApplePay(25, 'Donation')).resolves.toBe('paid');
    expect(donate).toHaveBeenCalledWith(25, 'Donation');
  });

  it('fails without the native module', async () => {
    await expect(load().donateWithApplePay(25, 'Donation')).resolves.toBe('failed');
  });
});
