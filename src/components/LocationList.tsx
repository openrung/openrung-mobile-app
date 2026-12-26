/**
 * The location picker: everything a connect can be aimed at, most useful first.
 *
 *  - Automatic, always there, even while the directory is loading or failed: it needs no list.
 *  - Recents: relays this device connected to, by exact relay. Only relays the broker still lists
 *    are offered, because a pinned relay that is gone fails the whole connect.
 *  - All locations: one row per country. Tapping it connects to any relay there, so the engine can
 *    fall back within the country. The chevron opens the individual relays for people who want one.
 *
 * On iOS a deliberate pull-down re-fetches the directory (the native control triggers too
 * eagerly); Android uses its RefreshControl. The refresh button does the same everywhere, and is
 * the only way on desktop.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useStrings } from '../i18n';
import { AUTO_TARGET, regionLabel, type ConnectionTarget } from '../model/connectionTarget';
import {
  groupByCountry,
  relayDisplayName,
  type DirectoryStatus,
  type ExitNodeCountry,
  type ExitNodeRegion,
  type ExitNodeRelay,
} from '../model/exitNode';
import type { RecentNode } from '../native/types';
import { monoFont, palette, tokens, type } from '../theme';
import { countryFlag } from './countryFlag';
import { BoltIcon, CheckIcon, ChevronDownIcon, ChevronUpIcon, RefreshIcon } from './Icons';
import { RelayClassBadge } from './RelayClassBadge';
import { Text } from './Text';

/** Enough for quick switching; the full history would push the locations off the first screen. */
const MAX_RECENTS = 3;

/** Overscroll (px) a pull must reach to refresh, well beyond the iOS default of about 60 to 80. */
const PULL_TO_REFRESH_THRESHOLD_PX = 120;

/**
 * Shown (untranslated, in every locale) while the list is pulled: Sun Yat-sen's political
 * testament, "The revolution has not yet succeeded; comrades, you must carry on the effort", as
 * brush calligraphy signed 孫文, tinted at render time. Deliberately not in the string tables:
 * it is a wink to Chinese-reading users and reads the same in every UI language.
 */
const PULL_QUOTE_IMAGE = require('../assets/pull-quote-calligraphy.png');
const PULL_QUOTE_A11Y = '革命尚未成功，同志仍須努力 - 孫中山';

/** A request to show one country. A new object asks again, even for the same country. */
export interface CountryFocus {
  countryCode: string;
}

export interface LocationListProps {
  regions: ExitNodeRegion[];
  directoryStatus: DirectoryStatus;
  recents: RecentNode[];
  /** The current choice, marked with a check. */
  target: ConnectionTarget;
  onSelect: (target: ConnectionTarget) => void;
  /** Forced directory re-fetch. */
  onRefresh: () => void;
  /** Opens this country and scrolls to it (a tapped map marker). */
  focus?: CountryFocus | null;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

type PinnedRecent = RecentNode & { relayId: string; relayName: string };

type Row =
  | { kind: 'auto' }
  | { kind: 'recentsHeader' }
  | { kind: 'recent'; node: PinnedRecent; nodeClass: ExitNodeRelay['nodeClass'] | null }
  | { kind: 'locationsHeader' }
  | { kind: 'notice' }
  | { kind: 'country'; country: ExitNodeCountry; expanded: boolean }
  | { kind: 'relay'; relay: ExitNodeRelay; region: ExitNodeRegion };

function rowKey(row: Row): string {
  switch (row.kind) {
    case 'recent':
      return `recent:${row.node.relayId}`;
    case 'country':
      return `country:${row.country.countryCode}`;
    case 'relay':
      return `relay:${row.relay.id}`;
    default:
      return row.kind;
  }
}

function isPinned(node: RecentNode): node is PinnedRecent {
  return (node.relayId?.trim().length ?? 0) > 0 && (node.relayName?.trim().length ?? 0) > 0;
}

/**
 * Recents that can still be connected to. Entries from old versions name no relay and are left
 * out. Relays missing from a loaded directory are too; while the directory is not loaded, absence
 * proves nothing, and hiding would empty the section exactly when the network is worst.
 */
function connectableRecents(
  recents: RecentNode[],
  regions: ExitNodeRegion[],
  directoryStatus: DirectoryStatus,
): Extract<Row, { kind: 'recent' }>[] {
  const classes = new Map(
    regions.flatMap(region => region.relays.map(relay => [relay.id, relay.nodeClass] as const)),
  );
  return recents
    .filter(isPinned)
    .filter(node => directoryStatus !== 'loaded' || classes.has(node.relayId))
    .slice(0, MAX_RECENTS)
    .map(node => ({ kind: 'recent', node, nodeClass: classes.get(node.relayId) ?? null }));
}

export function LocationList({
  regions,
  directoryStatus,
  recents,
  target,
  onSelect,
  onRefresh,
  focus = null,
  style,
  contentContainerStyle,
}: LocationListProps): React.JSX.Element {
  const s = useStrings();
  const listRef = useRef<FlatList<Row>>(null);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(
    () => new Set(focus != null ? [focus.countryCode] : []),
  );
  const refreshing = directoryStatus === 'loading';

  const countries = useMemo(() => groupByCountry(regions), [regions]);
  const relayCount = useMemo(
    () => regions.reduce((sum, region) => sum + region.nodeCount, 0),
    [regions],
  );

  const rows = useMemo<Row[]>(() => {
    const recentRows = connectableRecents(recents, regions, directoryStatus);
    return [
      { kind: 'auto' },
      ...(recentRows.length > 0 ? [{ kind: 'recentsHeader' } as const, ...recentRows] : []),
      { kind: 'locationsHeader' },
      ...(countries.length === 0 ? [{ kind: 'notice' } as const] : []),
      ...countries.flatMap((country): Row[] => {
        const isExpanded = expanded.has(country.countryCode);
        return [
          { kind: 'country', country, expanded: isExpanded },
          ...(isExpanded
            ? country.relays.map((entry): Row => ({ kind: 'relay', ...entry }))
            : []),
        ];
      }),
    ];
  }, [recents, regions, directoryStatus, countries, expanded]);

  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  useEffect(() => {
    if (focus == null) {
      return;
    }
    setExpanded(current => new Set(current).add(focus.countryCode));
    // Next frame: the rows this expands must be in the list before it can scroll to them.
    const frame = requestAnimationFrame(() => {
      const index = rowsRef.current.findIndex(
        row => row.kind === 'country' && row.country.countryCode === focus.countryCode,
      );
      if (index >= 0) {
        listRef.current?.scrollToIndex({ index, viewPosition: 0, viewOffset: 12, animated: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [focus]);

  const toggle = (countryCode: string) =>
    setExpanded(current => {
      const next = new Set(current);
      if (!next.delete(countryCode)) {
        next.add(countryCode);
      }
      return next;
    });

  // iOS pull to refresh. `pulling` gates the indicator so it costs nothing at rest; setting it
  // from the scroll listener is a no-op until the boolean flips.
  const [pulling, setPulling] = useState(false);
  const scrollY = useRef(new Animated.Value(0)).current;
  const handleScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        useNativeDriver: false,
        listener: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
          setPulling(event.nativeEvent.contentOffset.y < -8);
        },
      }),
    [scrollY],
  );
  const onPullRelease = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!refreshing && event.nativeEvent.contentOffset.y <= -PULL_TO_REFRESH_THRESHOLD_PX) {
      onRefresh();
    }
  };

  const renderRow = (row: Row): React.JSX.Element => {
    switch (row.kind) {
      case 'auto':
        return (
          <ChoiceRow
            leading={<BoltIcon color={palette.terminalGreen} />}
            title={s.locationAutomatic}
            detail={s.locationAutomaticHint}
            selected={target.kind === 'auto'}
            onPress={() => onSelect(AUTO_TARGET)}
          />
        );
      case 'recentsHeader':
        return <Text style={styles.sectionHeader}>{s.recentsLabel}</Text>;
      case 'recent': {
        const { node, nodeClass } = row;
        const relayName = node.relayName.trim();
        return (
          <ChoiceRow
            leading={<Text style={styles.flag}>{countryFlag(node.countryCode)}</Text>}
            title={node.label}
            detail={relayName}
            detailIsRelay
            nodeClass={nodeClass}
            selected={target.kind === 'relay' && target.relayId === node.relayId}
            onPress={() =>
              onSelect({
                kind: 'relay',
                countryCode: node.countryCode,
                relayId: node.relayId,
                relayName,
                location: node.label,
              })
            }
          />
        );
      }
      case 'locationsHeader':
        return (
          <View style={styles.locationsHeader}>
            <Text style={[styles.sectionHeader, styles.locationsHeaderText]}>
              {s.locationsAllHeader}
            </Text>
            {relayCount > 0 ? (
              <Text style={styles.relayCount}>{s.mapRelaysOnline(relayCount)}</Text>
            ) : null}
            <Pressable
              onPress={onRefresh}
              disabled={refreshing}
              hitSlop={6}
              style={({ pressed }) => [styles.refresh, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={s.locationsRefresh}
              accessibilityState={{ disabled: refreshing, busy: refreshing }}
            >
              {refreshing ? (
                <ActivityIndicator size="small" color={palette.terminalGreen} />
              ) : (
                <RefreshIcon color={palette.terminalGreen} size={18} />
              )}
            </Pressable>
          </View>
        );
      case 'notice': {
        const failed = directoryStatus === 'failed';
        const canRetry = failed || directoryStatus === 'loaded';
        return (
          <Pressable
            onPress={onRefresh}
            disabled={!canRetry}
            style={({ pressed }) => [styles.notice, pressed && styles.pressed]}
            accessibilityRole={canRetry ? 'button' : 'text'}
          >
            <Text style={[styles.noticeText, failed && styles.noticeFailed]}>
              {failed ? s.mapFailed : canRetry ? s.mapNoNodes : s.mapLoading}
            </Text>
          </Pressable>
        );
      }
      case 'country': {
        const { country } = row;
        const { countryCode, countryName, cities, relays } = country;
        return (
          <ChoiceRow
            leading={<Text style={styles.flag}>{countryFlag(countryCode)}</Text>}
            title={countryName}
            detail={[s.listRelayCount(relays.length), cities.join(', ')].filter(Boolean).join(' · ')}
            selected={target.kind === 'country' && target.countryCode === countryCode}
            onPress={() => onSelect({ kind: 'country', countryCode, countryName })}
            trailing={
              <Pressable
                onPress={() => toggle(countryCode)}
                style={({ pressed }) => [styles.expand, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`${s.locationsShowRelays}: ${countryName}`}
                accessibilityState={{ expanded: row.expanded }}
              >
                {row.expanded ? (
                  <ChevronUpIcon color={palette.dimText} size={20} />
                ) : (
                  <ChevronDownIcon color={palette.dimText} size={20} />
                )}
              </Pressable>
            }
          />
        );
      }
      case 'relay': {
        const { relay, region } = row;
        const relayName = relayDisplayName(relay);
        return (
          <ChoiceRow
            nested
            title={relayName}
            titleIsRelay
            detail={region.city ?? undefined}
            nodeClass={relay.nodeClass}
            selected={target.kind === 'relay' && target.relayId === relay.id}
            onPress={() =>
              onSelect({
                kind: 'relay',
                countryCode: region.countryCode,
                relayId: relay.id,
                relayName,
                location: regionLabel(region),
              })
            }
          />
        );
      }
    }
  };

  const isIOS = Platform.OS === 'ios';
  return (
    <View style={style}>
      <FlatList
        ref={listRef}
        data={rows}
        keyExtractor={rowKey}
        renderItem={({ item }) => renderRow(item)}
        accessibilityLabel={s.listContentDescription}
        showsVerticalScrollIndicator={false}
        // The directory is one page (50 relays), so measuring it all up front is cheap and lets
        // `focus` scroll straight to a country near the end.
        initialNumToRender={60}
        onScrollToIndexFailed={({ averageItemLength, index }) =>
          listRef.current?.scrollToOffset({ offset: averageItemLength * index, animated: true })
        }
        contentContainerStyle={contentContainerStyle}
        {...(isIOS
          ? { onScroll: handleScroll, scrollEventThrottle: 16, onScrollEndDrag: onPullRelease }
          : {
              refreshControl: (
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  tintColor={palette.terminalGreen}
                  colors={[palette.terminalGreen]}
                  progressBackgroundColor={palette.panel}
                />
              ),
            })}
      />
      {isIOS && pulling ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pullIndicator,
            {
              // Fully legible exactly at the threshold: that reads as "release to refresh".
              opacity: scrollY.interpolate({
                inputRange: [-PULL_TO_REFRESH_THRESHOLD_PX, 0],
                outputRange: [1, 0],
                extrapolate: 'clamp',
              }),
            },
          ]}
        >
          <Image
            source={PULL_QUOTE_IMAGE}
            style={styles.pullQuote}
            resizeMode="contain"
            accessibilityLabel={PULL_QUOTE_A11Y}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

interface ChoiceRowProps {
  title: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
  leading?: React.ReactNode;
  /** Sits beside the pressable part, so it can have an action of its own. */
  trailing?: React.ReactNode;
  nodeClass?: ExitNodeRelay['nodeClass'] | null;
  titleIsRelay?: boolean;
  detailIsRelay?: boolean;
  /** One relay under its country: indented to the country's name. */
  nested?: boolean;
}

function ChoiceRow({
  title,
  detail,
  selected,
  onPress,
  leading,
  trailing,
  nodeClass,
  titleIsRelay = false,
  detailIsRelay = false,
  nested = false,
}: ChoiceRowProps): React.JSX.Element {
  const s = useStrings();
  const classLabel =
    nodeClass == null
      ? null
      : nodeClass === 'foundation'
        ? s.relayClassOfficial
        : s.relayClassVolunteer;
  return (
    <View style={[styles.row, nested && styles.rowNested, selected && styles.rowSelected]}>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.choice, pressed && styles.choicePressed]}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={[title, detail, classLabel].filter(Boolean).join(', ')}
      >
        <View style={styles.leading}>{leading}</View>
        <View style={styles.text}>
          <Text style={titleIsRelay ? styles.relayTitle : type.rowTitle} numberOfLines={1}>
            {title}
          </Text>
          {detail != null && detail.length > 0 ? (
            <Text
              style={[type.rowDetail, detailIsRelay && styles.relayDetail]}
              numberOfLines={1}
            >
              {detail}
            </Text>
          ) : null}
        </View>
        {nodeClass != null ? <RelayClassBadge nodeClass={nodeClass} /> : null}
        {selected ? <CheckIcon color={palette.terminalGreen} size={20} strokeWidth={2.4} /> : null}
      </Pressable>
      {trailing}
    </View>
  );
}

const ROW_PADDING = 12;

const styles = StyleSheet.create({
  sectionHeader: {
    ...type.sectionHeader,
    paddingHorizontal: ROW_PADDING,
    paddingTop: 22,
    paddingBottom: 8,
  },
  locationsHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingEnd: 4,
  },
  locationsHeaderText: {
    flex: 1,
  },
  relayCount: {
    ...type.rowDetail,
    paddingBottom: 8,
  },
  refresh: {
    width: 40,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
  notice: {
    paddingHorizontal: ROW_PADDING,
    paddingVertical: 20,
  },
  noticeText: {
    ...type.rowDetail,
    fontSize: 14,
    lineHeight: 20,
  },
  noticeFailed: {
    color: palette.chipFailedText,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: tokens.rowDivider,
  },
  rowNested: {
    borderBottomColor: 'transparent',
  },
  rowSelected: {
    borderRadius: tokens.radiusSm,
    borderBottomColor: 'transparent',
    backgroundColor: tokens.accentFill,
  },
  choice: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingHorizontal: ROW_PADDING,
    paddingVertical: 10,
    borderRadius: tokens.radiusSm,
  },
  choicePressed: {
    backgroundColor: tokens.rowPressed,
  },
  leading: {
    width: 28,
    alignItems: 'center',
  },
  flag: {
    fontSize: 24,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  relayTitle: {
    color: palette.relayLine,
    fontFamily: monoFont,
    fontSize: 14,
  },
  relayDetail: {
    fontFamily: monoFont,
  },
  expand: {
    width: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pullIndicator: {
    position: 'absolute',
    top: 14,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  // 3:2 like the source image; fits the gap a full pull opens above the first row.
  pullQuote: {
    width: 132,
    height: 88,
    tintColor: palette.terminalGreen,
  },
});
