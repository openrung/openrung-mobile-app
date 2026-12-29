import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { AccessibilityInfo, Alert, Linking, Text, TextInput } from 'react-native';

import type { DonationOutcome } from '../../src/native/OpenRungDonation';

const mockDonate = jest.fn<Promise<DonationOutcome>, [number, string]>();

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
}));

jest.mock('../../src/native/OpenRungDonation', () => ({
  donateWithApplePay: (dollars: number, label: string) => mockDonate(dollars, label),
}));

import { ApplePayDonateButton } from '../../src/components/ApplePayDonateButton';
import { Confetti } from '../../src/components/Confetti';
import { LadderLogo } from '../../src/components/LadderLogo';
import { DonateScreen } from '../../src/screens/DonateScreen';

let tree: ReactTestRenderer.ReactTestRenderer;
let alert: jest.SpyInstance;

beforeEach(async () => {
  mockDonate.mockReset().mockResolvedValue('cancelled');
  (AccessibilityInfo.announceForAccessibilityWithOptions as jest.Mock).mockClear();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<DonateScreen onBack={jest.fn()} />);
  });
});

afterEach(async () => {
  alert.mockRestore();
  await ReactTestRenderer.act(async () => tree.unmount());
});

/** The test renderer knows a memoized component only by the component inside it. */
const findMemoized = (component: object) =>
  tree.root.findAllByType((component as { type: React.ElementType }).type);
const confetti = () => findMemoized(Confetti);
const logos = () => findMemoized(LadderLogo);

const texts = () => tree.root.findAllByType(Text).map(text => text.props.children);

async function press(label: string): Promise<void> {
  const button = tree.root
    .findAll(node => typeof node.props.onPress === 'function')
    .find(node => node.findAllByType(Text).some(text => text.props.children === label))!;
  await ReactTestRenderer.act(async () => button.props.onPress());
}

async function pressApplePay(): Promise<void> {
  await ReactTestRenderer.act(async () =>
    tree.root.findByType(ApplePayDonateButton).props.onPress(),
  );
}

/** Presses the button and leaves the donation running until the returned function ends it. */
async function startDonation(): Promise<(outcome: DonationOutcome) => void> {
  let settle!: (outcome: DonationOutcome) => void;
  mockDonate.mockReturnValue(
    new Promise(resolve => {
      settle = resolve;
    }),
  );
  await ReactTestRenderer.act(async () => {
    tree.root.findByType(ApplePayDonateButton).props.onPress();
  });
  return settle;
}

async function type(amount: string): Promise<void> {
  await ReactTestRenderer.act(async () =>
    tree.root.findByType(TextInput).props.onChangeText(amount),
  );
}

it('asks for the amount that is marked', async () => {
  await pressApplePay();
  await press('$50');
  await pressApplePay();
  expect(mockDonate.mock.calls).toEqual([
    [10, 'Donation'],
    [50, 'Donation'],
  ]);
});

it('takes another whole amount', async () => {
  await press('Other');
  for (const amount of ['1', '75', ' 2500 ', '٣٠', '۴۰', '၅၀']) {
    await type(amount);
    await pressApplePay();
  }
  expect(mockDonate.mock.calls.map(([dollars]) => dollars)).toEqual([1, 75, 2500, 30, 40, 50]);
  expect(alert).not.toHaveBeenCalled();
});

it('never guesses at an amount it cannot use', async () => {
  await press('Other');
  const amounts = ['', '0', '2501', '10000', '12.50', '12,50', '1,000', '۱٫۵', '-5', '1e3'];
  for (const amount of amounts) {
    await type(amount);
    await pressApplePay();
  }
  expect(mockDonate).not.toHaveBeenCalled();
  expect(alert.mock.calls).toEqual(
    amounts.map(() => ['Enter a whole amount from $1 to $2,500.']),
  );
});

it('thanks the donor once the donation is paid', async () => {
  mockDonate.mockResolvedValue('paid');
  await pressApplePay();
  expect(texts()).toContain('Thank you!');
  expect(texts()).toContainEqual(expect.stringContaining('receipt'));
  expect(logos().map(logo => logo.props.still)).toEqual([false]);
  expect(confetti()).toHaveLength(1);
  expect(AccessibilityInfo.announceForAccessibilityWithOptions).toHaveBeenCalledWith(
    expect.stringContaining('receipt'),
    { queue: true },
  );
  expect(tree.root.findAllByType(ApplePayDonateButton)).toHaveLength(0);
  expect(alert).not.toHaveBeenCalled();
});

it('shows the logo without confetti with Reduce Motion', async () => {
  const [, changed] = (AccessibilityInfo.addEventListener as jest.Mock).mock.calls.at(-1);
  await ReactTestRenderer.act(async () => changed(true));
  mockDonate.mockResolvedValue('paid');
  await pressApplePay();
  expect(logos().map(logo => logo.props.still)).toEqual([true]);
  expect(confetti()).toHaveLength(0);
});

it.each([
  ['failed', 'Donation not completed', 'was not charged'],
  ['unknown', 'Donation not confirmed', 'may have been charged'],
] as const)('explains a donation that ended as %s', async (outcome, title, body) => {
  mockDonate.mockResolvedValue(outcome);
  await pressApplePay();
  expect(alert).toHaveBeenCalledWith(title, expect.stringContaining(body));
  expect(texts()).not.toContain('Thank you!');
  expect(confetti()).toHaveLength(0);
});

it('offers no second donation until the first is settled', async () => {
  const settle = await startDonation();
  expect(tree.root.findAllByType(ApplePayDonateButton)).toHaveLength(0);
  expect(texts()).not.toContain('Other ways to give');

  await ReactTestRenderer.act(async () => settle('cancelled'));
  expect(tree.root.findAllByType(ApplePayDonateButton)).toHaveLength(1);
  expect(texts()).toContain('Other ways to give');
});

it('starts one donation for two quick taps', async () => {
  let settle!: (outcome: DonationOutcome) => void;
  // As the native module does: it refuses a second donation at once while the first is running.
  mockDonate.mockResolvedValue('cancelled').mockReturnValueOnce(
    new Promise(resolve => {
      settle = resolve;
    }),
  );
  const { onPress } = tree.root.findByType(ApplePayDonateButton).props;
  await ReactTestRenderer.act(async () => {
    onPress();
    onPress();
  });
  expect(mockDonate).toHaveBeenCalledTimes(1);
  expect(tree.root.findAllByType(ApplePayDonateButton)).toHaveLength(0);
  await ReactTestRenderer.act(async () => settle('cancelled'));
});

async function leaveAndComeBack(): Promise<void> {
  await ReactTestRenderer.act(async () => tree.unmount());
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<DonateScreen onBack={jest.fn()} />);
  });
}

it('still waits for the donation when the donor leaves and comes back', async () => {
  const settle = await startDonation();
  await leaveAndComeBack();
  expect(tree.root.findAllByType(ApplePayDonateButton)).toHaveLength(0);
  expect(texts()).not.toContain('Other ways to give');

  await ReactTestRenderer.act(async () => settle('failed'));
  expect(alert).toHaveBeenCalledTimes(1);
  expect(alert).toHaveBeenCalledWith('Donation not completed', expect.anything());
  expect(tree.root.findAllByType(ApplePayDonateButton)).toHaveLength(1);
  expect(texts()).toContain('Other ways to give');
});

it('keeps the amount of the donation when the donor leaves and comes back', async () => {
  await press('$100');
  let settle = await startDonation();
  await leaveAndComeBack();
  await ReactTestRenderer.act(async () => settle('failed'));
  await pressApplePay();
  expect(mockDonate).toHaveBeenLastCalledWith(100, 'Donation');

  await press('Other');
  await type('75');
  settle = await startDonation();
  await leaveAndComeBack();
  expect(tree.root.findByType(TextInput).props.value).toBe('75');
  await ReactTestRenderer.act(async () => settle('failed'));
  await pressApplePay();
  expect(mockDonate).toHaveBeenLastCalledWith(75, 'Donation');
});

it('thanks a donor who left and came back on the screen, not over the form', async () => {
  const settle = await startDonation();
  await leaveAndComeBack();
  await ReactTestRenderer.act(async () => settle('paid'));
  expect(texts()).toContain('Thank you!');
  expect(tree.root.findAllByType(ApplePayDonateButton)).toHaveLength(0);
  expect(texts()).not.toContain('Other ways to give');
  expect(confetti()).toHaveLength(1);
  expect(logos().map(logo => logo.props.still)).toEqual([false]);
  expect(AccessibilityInfo.announceForAccessibilityWithOptions).toHaveBeenCalledTimes(1);
  expect(alert).not.toHaveBeenCalled();
});

it('still thanks a donor who has left the screen', async () => {
  const settle = await startDonation();
  await ReactTestRenderer.act(async () => tree.unmount());
  await ReactTestRenderer.act(async () => settle('paid'));
  expect(alert).toHaveBeenCalledWith('Thank you!', expect.stringContaining('receipt'));
});

it('says nothing when the donor closes the payment sheet', async () => {
  await pressApplePay();
  expect(alert).not.toHaveBeenCalled();
  expect(texts()).not.toContain('Thank you!');
  expect(confetti()).toHaveLength(0);
});

it('links to Every.org for other gifts', async () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await press('Other ways to give');
  expect(openURL).toHaveBeenCalledWith(
    'https://www.every.org/openrung-foundation?code=af922628#/donate',
  );
  openURL.mockRestore();
});
