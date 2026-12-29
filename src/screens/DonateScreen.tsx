/**
 * Donating with Apple Pay. The Donate buttons open this screen where Apple Pay can be used, and
 * Every.org everywhere else; this screen links to Every.org too, for the gifts it cannot take.
 */
import React, { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type KeyboardTypeOptions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApplePayDonateButton } from '../components/ApplePayDonateButton';
import { Confetti } from '../components/Confetti';
import { LadderLogo } from '../components/LadderLogo';
import { ScreenHeader } from '../components/ScreenHeader';
import { RowGroup, SettingRow } from '../components/SettingRow';
import { Text } from '../components/Text';
import { AppConfig } from '../config';
import { useStrings } from '../i18n';
import { edgePadding, layout } from '../layout';
import { donateWithApplePay, type DonationOutcome } from '../native/OpenRungDonation';
import { useReduceMotion } from '../reduceMotion';
import { palette, tokens, type } from '../theme';

export interface DonateScreenProps {
  onBack: () => void;
}

/** Whole US dollars, like the limits, which the website's donation endpoint shares. */
const AMOUNTS = [5, 10, 25, 50, 100];
const MIN_AMOUNT = 1;
const MAX_AMOUNT = 2500;

/** Western digits in every language. React Native supports it, but its types leave it out. */
const DIGITS_KEYBOARD = 'ascii-capable-number-pad' as KeyboardTypeOptions;

/**
 * The amount in the text field, or null unless it is a plain whole number within the limits.
 * Arabic, Persian and Burmese digits count too: other keyboards and pasted text can bring them.
 */
function parseAmount(text: string): number | null {
  const digits = text.trim().replace(/[٠-٩۰-۹၀-၉]/g, digit => String(digit.charCodeAt(0) % 16));
  const amount = /^\d+$/.test(digits) ? Number(digits) : 0;
  return amount >= MIN_AMOUNT && amount <= MAX_AMOUNT ? amount : null;
}

export function openEveryOrg(): void {
  Linking.openURL(AppConfig.DONATE_URL).catch(() => {
    // Ignore: no browser available.
  });
}

/**
 * The donation whose outcome is not known yet. Kept outside the screen, which the donor can leave
 * and open again while the card is being charged.
 */
let running: { amount: number; outcome: Promise<DonationOutcome> } | null = null;

export function isDonationRunning(): boolean {
  return running != null;
}

/** Turns the open donate screen into the thank-you, whichever screen the donation began on. */
let showThanks: (() => void) | null = null;

export function DonateScreen({ onBack }: DonateScreenProps): React.JSX.Element {
  const s = useStrings();
  const insets = useSafeAreaInsets();
  const firstAmount = running?.amount ?? 10;
  /** One of AMOUNTS, or null for the amount in the text field. */
  const [choice, setChoice] = useState(AMOUNTS.includes(firstAmount) ? firstAmount : null);
  const [other, setOther] = useState(choice == null ? String(firstAmount) : '');
  const [isPaid, setIsPaid] = useState(false);
  /** Until the outcome is known: the payment sheet can close while the charge is still running. */
  const [isPending, setIsPending] = useState(running != null);
  /** Asked for when the screen opens, so that the answer is there long before the thank-you. */
  const reduceMotion = useReduceMotion();
  useEffect(() => {
    showThanks = () => setIsPaid(true);
    running?.outcome.then(() => setIsPending(false));
    return () => {
      showThanks = null;
    };
  }, []);

  const onDonate = async () => {
    // A second tap before the button is gone.
    if (running != null) {
      return;
    }
    const amount = choice ?? parseAmount(other);
    if (amount == null) {
      Alert.alert(s.donateAmountRange);
      return;
    }
    setIsPending(true);
    running = {
      amount,
      outcome: donateWithApplePay(amount, s.donateItem).finally(() => {
        running = null;
      }),
    };
    const outcome = await running.outcome;
    setIsPending(false);
    switch (outcome) {
      case 'paid':
        if (showThanks != null) {
          showThanks();
          // Every other outcome is an alert, which screen readers read out by themselves.
          AccessibilityInfo.announceForAccessibilityWithOptions(
            `${s.donateThanksTitle} ${s.donateThanksBody}`,
            { queue: true },
          );
        } else {
          Alert.alert(s.donateThanksTitle, s.donateThanksBody);
        }
        break;
      case 'failed':
        Alert.alert(s.donateFailedTitle, s.donateFailedBody);
        break;
      case 'unknown':
        Alert.alert(s.donateUnknownTitle, s.donateUnknownBody);
        break;
      case 'cancelled':
        break;
    }
  };

  const amountButton = (value: number | null) => {
    const selected = choice === value;
    return (
      <Pressable
        key={value}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected, disabled: isPending }}
        disabled={isPending}
        onPress={() => setChoice(value)}
        style={({ pressed }) => [
          styles.amount,
          selected && styles.amountSelected,
          pressed && styles.pressed,
        ]}
      >
        {/* On one line at any text size: "$100" must not break into "$10" and "0". */}
        <Text
          style={[styles.amountLabel, selected && styles.amountLabelSelected]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {value == null ? s.donateOther : `$${value}`}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={styles.root}>
      {/* Before the content, to fall behind it. */}
      {isPaid && !reduceMotion ? <Confetti /> : null}
      <ScrollView
        // Starts the thank-you at the top, wherever the form was scrolled to.
        key={isPaid ? 'thanks' : 'form'}
        contentContainerStyle={edgePadding(insets, 8)}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.content, layout.column]}>
          <ScreenHeader title={s.donateTitle} onBack={onBack} />

          {isPaid ? (
            <>
              <View style={styles.thanks}>
                <Text style={type.headline} accessibilityRole="header">
                  {s.donateThanksTitle}
                </Text>
                <Text style={type.paragraph}>{s.donateThanksBody}</Text>
              </View>
              <LadderLogo still={reduceMotion} />
            </>
          ) : (
            <>
              <Text style={type.paragraph}>{s.donateUse}</Text>

              <View style={styles.section}>
                <Text style={styles.header} accessibilityRole="header">
                  {s.donateAmountHeader}
                </Text>
                <View style={styles.amounts} accessibilityRole="radiogroup">
                  {AMOUNTS.map(amountButton)}
                  {amountButton(null)}
                </View>
                {choice == null ? (
                  <>
                    <View style={styles.other}>
                      <Text style={styles.otherText}>$</Text>
                      <TextInput
                        style={[styles.otherText, styles.otherInput]}
                        value={other}
                        onChangeText={setOther}
                        editable={!isPending}
                        autoFocus
                        keyboardType={DIGITS_KEYBOARD}
                        keyboardAppearance="dark"
                        selectionColor={palette.terminalGreen}
                        accessibilityLabel={s.donateAmountHeader}
                      />
                    </View>
                    <Text style={styles.note}>{s.donateAmountRange}</Text>
                  </>
                ) : null}
              </View>

              {isPending ? (
                <ActivityIndicator style={styles.pending} color={palette.terminalGreen} />
              ) : (
                <ApplePayDonateButton onPress={onDonate} />
              )}

              <View style={styles.section}>
                <Text style={styles.note}>{s.donateTaxNote}</Text>
                <Text style={styles.note}>{s.donatePrivacyNote}</Text>
              </View>

              {/* Not while a donation may still go through: it could be given twice. */}
              {isPending ? null : (
                <RowGroup>
                  <SettingRow
                    title={s.donateMoreTitle}
                    subtitle={s.donateMoreSubtitle}
                    onPress={openEveryOrg}
                    external
                  />
                </RowGroup>
              )}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.screen,
  },
  content: {
    gap: 20,
  },
  section: {
    gap: 8,
  },
  header: {
    ...type.sectionHeader,
    paddingHorizontal: 4,
  },
  note: {
    ...type.rowDetail,
    lineHeight: 19,
    paddingHorizontal: 4,
  },
  amounts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  // Three to a row.
  amount: {
    flexBasis: '30%',
    flexGrow: 1,
    minHeight: 52,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.radiusMd,
    borderWidth: 1,
    borderColor: tokens.glassBorder,
    backgroundColor: palette.panel,
  },
  amountSelected: {
    borderColor: palette.terminalGreen,
    backgroundColor: tokens.accentFill,
  },
  amountLabel: {
    ...type.button,
    color: palette.bodyText,
  },
  amountLabelSelected: {
    color: palette.terminalGreen,
  },
  pressed: {
    opacity: 0.7,
  },
  // Left to right in every language, like the "$10" on the buttons.
  other: {
    direction: 'ltr',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
    paddingHorizontal: 16,
    borderRadius: tokens.radiusMd,
    borderWidth: 1,
    borderColor: palette.terminalGreen,
    backgroundColor: palette.panel,
  },
  otherText: {
    color: palette.bodyText,
    fontSize: 20,
    fontWeight: '600',
  },
  otherInput: {
    flex: 1,
    minHeight: 52,
    textAlign: 'left',
  },
  // As tall as the button it stands in for.
  pending: {
    height: 52,
  },
  thanks: {
    gap: 12,
    paddingTop: 4,
  },
});
