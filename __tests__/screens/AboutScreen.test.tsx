import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Alert, Linking, Share, Text } from 'react-native';

import type { DonationOutcome } from '../../src/native/OpenRungDonation';

const mockShareInstalledApk = jest.fn<Promise<void>, [string]>();
const mockCanDonateWithApplePay = jest.fn<Promise<boolean>, []>();
const mockDonateWithApplePay = jest.fn<Promise<DonationOutcome>, []>();

// Jest's react-native preset resolves Platform.OS to 'ios', so giving the config an App Store
// link is all it takes to make the iOS sharing row available.
jest.mock('../../src/config', () => {
  const actual = jest.requireActual('../../src/config');
  return {
    ...actual,
    AppConfig: {
      ...actual.AppConfig,
      APP_STORE_URL: 'https://apps.apple.com/app/id0000000000',
    },
  };
});

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => {}),
    removeItem: jest.fn(async () => {}),
  },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  useSafeAreaFrame: () => ({ x: 0, y: 0, width: 320, height: 640 }),
}));

jest.mock('../../src/native/OpenRungApkShare', () => ({
  isApkShareAvailable: true,
  shareInstalledApk: (chooserTitle: string) =>
    mockShareInstalledApk(chooserTitle),
  apkShareErrorCode: (error: unknown) =>
    typeof error === 'object' && error != null && 'code' in error
      ? (error as { code: string }).code
      : null,
}));

jest.mock('../../src/native/OpenRungDonation', () => ({
  canDonateWithApplePay: () => mockCanDonateWithApplePay(),
  donateWithApplePay: () => mockDonateWithApplePay(),
}));

import { ApplePayDonateButton } from '../../src/components/ApplePayDonateButton';
import { AboutScreen } from '../../src/screens/AboutScreen';
import { DonateScreen } from '../../src/screens/DonateScreen';

async function renderAbout(
  onOpenDonate = jest.fn(),
): Promise<ReactTestRenderer.ReactTestRenderer> {
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <AboutScreen onOpenDonate={onOpenDonate} onOpenLicenses={jest.fn()} />,
    );
  });
  return tree!;
}

function findButton(
  tree: ReactTestRenderer.ReactTestRenderer,
  title: string,
): ReactTestRenderer.ReactTestInstance {
  return tree.root
    .findAll(node => typeof node.props.onPress === 'function')
    .find(node =>
      node.findAllByType(Text).some(text => text.props.children === title),
    )!;
}

async function unmount(
  tree: ReactTestRenderer.ReactTestRenderer,
): Promise<void> {
  await ReactTestRenderer.act(async () => {
    tree.unmount();
  });
}

describe('AboutScreen Android APK sharing', () => {
  beforeEach(() => {
    mockShareInstalledApk.mockReset();
  });

  it('opens the native share sheet', async () => {
    mockShareInstalledApk.mockResolvedValue(undefined);
    const tree = await renderAbout();
    await ReactTestRenderer.act(async () => {
      findButton(tree, 'Share OpenRung offline').props.onPress();
      await Promise.resolve();
    });

    expect(mockShareInstalledApk).toHaveBeenCalledWith(
      'Share OpenRung offline',
    );
    await unmount(tree);
  });

  it('explains why a split install cannot be shared', async () => {
    mockShareInstalledApk.mockRejectedValue(
      Object.assign(new Error('split install'), {
        code: 'E_SPLIT_APK_INSTALL',
      }),
    );
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const tree = await renderAbout();

    await ReactTestRenderer.act(async () => {
      findButton(tree, 'Share OpenRung offline').props.onPress();
      await Promise.resolve();
    });

    expect(alert).toHaveBeenCalledWith(
      'Unable to share OpenRung',
      'This copy was installed as multiple APK files and cannot be shared safely. Install the standalone OpenRung APK to use offline sharing.',
    );
    alert.mockRestore();
    await unmount(tree);
  });
});

describe('AboutScreen iOS App Store sharing', () => {
  it('opens the system share sheet', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: Share.sharedAction });
    const tree = await renderAbout();
    await ReactTestRenderer.act(async () => {
      findButton(tree, 'Share OpenRung').props.onPress();
      await Promise.resolve();
    });

    expect(share).toHaveBeenCalledWith(
      {
        message: 'Get OpenRung on the App Store:',
        url: 'https://apps.apple.com/app/id0000000000',
      },
      { subject: 'Share OpenRung' },
    );
    share.mockRestore();
    await unmount(tree);
  });

  it('surfaces an alert when the share sheet cannot be opened', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockRejectedValue(new Error('share sheet unavailable'));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const tree = await renderAbout();

    await ReactTestRenderer.act(async () => {
      findButton(tree, 'Share OpenRung').props.onPress();
      await Promise.resolve();
    });

    expect(alert).toHaveBeenCalledWith(
      'Unable to share OpenRung',
      'The App Store link could not be shared. Try again.',
    );
    share.mockRestore();
    alert.mockRestore();
    await unmount(tree);
  });
});

describe('AboutScreen links', () => {
  it('opens the privacy policy from the About tab', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const tree = await renderAbout();

    await ReactTestRenderer.act(async () => {
      findButton(tree, 'Privacy policy').props.onPress();
      await Promise.resolve();
    });

    expect(openURL).toHaveBeenCalledWith('https://www.openrung.org/privacy');
    openURL.mockRestore();
    await unmount(tree);
  });

  it('opens an X post that tags OpenRung from the About tab', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const tree = await renderAbout();

    await ReactTestRenderer.act(async () => {
      findButton(tree, 'Give us a shoutout on X').props.onPress();
      await Promise.resolve();
    });

    expect(openURL).toHaveBeenCalledWith(
      'https://x.com/intent/post?text=.%40OpenRung%20',
    );
    openURL.mockRestore();
    await unmount(tree);
  });
});

describe('AboutScreen donate button', () => {
  it.each([
    [true, 'the donate screen'],
    [false, 'Every.org'],
  ])('with Apple Pay available: %s, opens %s', async available => {
    mockCanDonateWithApplePay.mockResolvedValue(available);
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const onOpenDonate = jest.fn();
    const tree = await renderAbout(onOpenDonate);

    await ReactTestRenderer.act(async () => {
      await findButton(tree, 'Donate').props.onPress();
    });

    expect(onOpenDonate).toHaveBeenCalledTimes(available ? 1 : 0);
    expect(openURL.mock.calls).toEqual(
      available ? [] : [['https://www.every.org/openrung-foundation?code=af922628#/donate']],
    );
    openURL.mockRestore();
    await unmount(tree);
  });

  it('goes back to a running donation even where Apple Pay is no longer available', async () => {
    mockCanDonateWithApplePay.mockResolvedValue(false);
    let settle!: (outcome: DonationOutcome) => void;
    mockDonateWithApplePay.mockReturnValue(
      new Promise(resolve => {
        settle = resolve;
      }),
    );
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    let donateScreen!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      donateScreen = ReactTestRenderer.create(<DonateScreen onBack={jest.fn()} />);
    });
    await ReactTestRenderer.act(async () => {
      donateScreen.root.findByType(ApplePayDonateButton).props.onPress();
    });
    await unmount(donateScreen);

    const onOpenDonate = jest.fn();
    const tree = await renderAbout(onOpenDonate);
    const donate = () =>
      ReactTestRenderer.act(async () => {
        await findButton(tree, 'Donate').props.onPress();
      });
    await donate();
    expect(onOpenDonate).toHaveBeenCalledTimes(1);
    expect(openURL).not.toHaveBeenCalled();

    await ReactTestRenderer.act(async () => settle('cancelled'));
    await donate();
    expect(onOpenDonate).toHaveBeenCalledTimes(1);
    expect(openURL).toHaveBeenCalledTimes(1);
    openURL.mockRestore();
    await unmount(tree);
  });
});

describe('AboutScreen story', () => {
  it('leads with the belief and unfolds the full text on request', async () => {
    const tree = await renderAbout();
    const body = () =>
      tree.root
        .findAllByType(Text)
        .filter(text => String(text.props.children).includes('We are building a ladder'));
    expect(body()).toHaveLength(0);
    await ReactTestRenderer.act(async () => {
      findButton(tree, 'Read our story').props.onPress();
    });
    expect(body()).toHaveLength(1);
    await unmount(tree);
  });
});
