/**
 * Grouped rows for Settings, About and the screens under them: a `RowGroup` is one
 * bordered block with an optional header above and note below, and its `SettingRow`s
 * are separated by hairlines.
 *
 * Every row draws its own top hairline and the group clips the first one away, so rows
 * can come from fragments or conditional sections without the group knowing about them.
 */
import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { palette, tokens, type } from '../theme';
import { CheckIcon, ChevronRightIcon, ExternalIcon, type Icon } from './Icons';
import { Text } from './Text';

/**
 * Role of a control that opens the browser. react-native-web leaves Enter on a link to the
 * browser, which only acts on a real `<a href>`, so on desktop it has to be a button.
 */
export const EXTERNAL_LINK_ROLE = Platform.OS === 'web' ? 'button' : 'link';

export interface RowGroupProps {
  header?: string;
  note?: string;
  children: React.ReactNode;
}

export function RowGroup({ header, note, children }: RowGroupProps): React.JSX.Element {
  return (
    <View style={styles.section}>
      {header != null ? (
        <Text style={styles.header} accessibilityRole="header">
          {header}
        </Text>
      ) : null}
      <View style={styles.group}>
        <View style={styles.rows}>{children}</View>
      </View>
      {note != null ? <Text style={styles.note}>{note}</Text> : null}
    </View>
  );
}

export interface SettingRowProps {
  title: string;
  /** Second line. Leave it out when the title says enough. */
  subtitle?: string;
  /** Current value, shown at the end of the row. */
  value?: string;
  icon?: Icon;
  onPress?: () => void;
  /** Only meaningful with `onPress`: dims the row and ignores presses. */
  disabled?: boolean;
  /** The row opens the browser, not another screen. */
  external?: boolean;
  /** The row is one choice of a list; true marks the current one. */
  selected?: boolean;
  trailing?: React.ReactNode;
}

export function SettingRow({
  title,
  subtitle,
  value,
  icon: RowIcon,
  onPress,
  disabled = false,
  external = false,
  selected,
  trailing,
}: SettingRowProps): React.JSX.Element {
  let end = trailing;
  if (end == null && selected != null) {
    end = selected ? <CheckIcon color={palette.terminalGreen} size={20} strokeWidth={2.4} /> : null;
  } else if (end == null && onPress != null) {
    const EndIcon = external ? ExternalIcon : ChevronRightIcon;
    end = <EndIcon color={palette.dimText} size={18} />;
  }

  const inner = (
    <>
      {RowIcon != null ? <RowIcon color={palette.terminalGreen} size={22} /> : null}
      <View style={styles.text}>
        <Text style={type.rowTitle}>{title}</Text>
        {subtitle != null ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {value != null ? (
        <Text style={styles.value} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {end}
    </>
  );

  if (onPress == null) {
    return <View style={styles.row}>{inner}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.row,
        pressed && styles.rowPressed,
        disabled && styles.rowDisabled,
      ]}
      accessibilityRole={selected != null ? 'radio' : external ? EXTERNAL_LINK_ROLE : 'button'}
      accessibilityState={selected != null ? { disabled, checked: selected } : { disabled }}
    >
      {inner}
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
  group: {
    borderRadius: tokens.radiusMd,
    borderWidth: 1,
    borderColor: tokens.glassBorder,
    backgroundColor: palette.panel,
    overflow: 'hidden',
  },
  rows: {
    marginTop: -StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 54,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: tokens.rowDivider,
  },
  rowPressed: {
    backgroundColor: tokens.rowPressed,
  },
  rowDisabled: {
    opacity: 0.45,
  },
  text: {
    flex: 1,
    gap: 3,
  },
  subtitle: {
    ...type.rowDetail,
    lineHeight: 18,
  },
  value: {
    color: palette.dimText,
    fontSize: 15,
    flexShrink: 0,
    maxWidth: '45%',
  },
});
