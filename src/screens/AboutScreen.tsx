/**
 * About us tab: why OpenRung exists, what someone can do for it, and the fine print.
 *
 * The mission is a statement first and a story second: the belief in large type, the full text
 * behind "Read our story". The ways to help come next, with donating as the one filled button,
 * then sharing the app (Android: the installed APK, offline; iOS: the App Store link).
 */
import React, { useCallback, useState } from 'react';
import {
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from 'react-native';

import {
  ChevronDownIcon,
  DocumentIcon,
  HeartIcon,
  ShareIcon,
  ShieldIcon,
} from '../components/Icons';
import { EXTERNAL_LINK_ROLE, RowGroup, SettingRow } from '../components/SettingRow';
import {
  BlueskyIcon,
  GitHubIcon,
  InstagramIcon,
  TelegramIcon,
  ThreadsIcon,
  WebsiteIcon,
  XIcon,
} from '../components/SocialIcons';
import { Text } from '../components/Text';
import { APP_VERSION, AppConfig } from '../config';
import { useStrings } from '../i18n';
import { edgePadding, layout, useTabSceneColumns } from '../layout';
import {
  apkShareErrorCode,
  isApkShareAvailable,
  shareInstalledApk,
} from '../native/OpenRungApkShare';
import { canDonateWithApplePay } from '../native/OpenRungDonation';
import { monoFont, palette, tokens, type } from '../theme';
import { isDonationRunning } from './DonateScreen';

export interface AboutScreenProps {
  onOpenDonate: () => void;
  onOpenLicenses: () => void;
}

/** Hidden until APP_STORE_URL is configured. */
const isAppStoreShareAvailable =
  Platform.OS === 'ios' && AppConfig.APP_STORE_URL.length > 0;

const SOCIAL_LINKS = [
  {
    label: 'OpenRung website',
    url: AppConfig.WEBSITE_URL,
    color: palette.terminalGreen,
    Icon: WebsiteIcon,
  },
  {
    label: 'OpenRung on GitHub',
    url: AppConfig.GITHUB_URL,
    color: palette.bodyText,
    Icon: GitHubIcon,
  },
  {
    label: 'OpenRung on X',
    url: AppConfig.X_URL,
    color: palette.bodyText,
    Icon: XIcon,
  },
  {
    label: 'OpenRung on Threads',
    url: AppConfig.THREADS_URL,
    color: palette.bodyText,
    Icon: ThreadsIcon,
  },
  {
    label: 'OpenRung on Bluesky',
    url: AppConfig.BLUESKY_URL,
    color: '#1185FE',
    Icon: BlueskyIcon,
  },
  {
    label: 'OpenRung on Instagram',
    url: AppConfig.INSTAGRAM_URL,
    color: '#E4405F',
    Icon: InstagramIcon,
  },
  {
    label: 'OpenRung Telegram bot',
    url: AppConfig.TELEGRAM_URL,
    color: '#26A5E4',
    Icon: TelegramIcon,
  },
] as const;

function openUrl(url: string): void {
  Linking.openURL(url).catch(() => {
    // Ignore: no browser or matching app available.
  });
}

export function AboutScreen({
  onOpenDonate,
  onOpenLicenses,
}: AboutScreenProps): React.JSX.Element {
  const s = useStrings();
  const { insets, twoColumns, contentWidth, columnWidth } = useTabSceneColumns();
  const columnStyle = { width: columnWidth };
  const [storyOpen, setStoryOpen] = useState(false);

  const onDonate = async () => {
    // A running donation comes first: on Every.org it could be given a second time.
    if (isDonationRunning() || (await canDonateWithApplePay())) {
      onOpenDonate();
    } else {
      openUrl(AppConfig.DONATE_URL);
    }
  };

  const onShareApk = useCallback(() => {
    shareInstalledApk(s.shareApkTitle).catch(error => {
      const message =
        apkShareErrorCode(error) === 'E_SPLIT_APK_INSTALL'
          ? s.shareApkSplitInstallError
          : s.shareApkErrorBody;
      Alert.alert(s.shareApkErrorTitle, message);
    });
  }, [s]);

  const onShareAppStore = useCallback(() => {
    Share.share(
      { message: s.shareAppStoreMessage, url: AppConfig.APP_STORE_URL },
      { subject: s.shareAppStoreTitle },
    ).catch(() => {
      Alert.alert(s.shareAppStoreErrorTitle, s.shareAppStoreErrorBody);
    });
  }, [s]);

  return (
    <ScrollView style={styles.root} contentContainerStyle={edgePadding(insets, 20)}>
      <View style={[styles.content, twoColumns && layout.twoColumns, { width: contentWidth }]}>
        <View style={[styles.sections, columnStyle]}>
          <View style={styles.identity}>
            <Text style={styles.wordmark}>{s.appName}</Text>
            <Text style={styles.version}>v{APP_VERSION}</Text>
          </View>
          <View style={styles.mission}>
            <Text style={styles.missionLead} accessibilityRole="header">
              {s.aboutMissionLead}
            </Text>
            {/* With room for two columns the story has its own, so there is nothing to fold away. */}
            {storyOpen || twoColumns ? (
              <Text style={styles.missionBody}>{s.aboutMissionBody}</Text>
            ) : (
              <Pressable
                onPress={() => setStoryOpen(true)}
                style={({ pressed }) => [styles.readMore, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityState={{ expanded: false }}
              >
                <Text style={styles.readMoreLabel}>{s.aboutReadMore}</Text>
                <ChevronDownIcon color={palette.terminalGreen} size={18} />
              </Pressable>
            )}
          </View>
        </View>

        <View style={[styles.sections, columnStyle]}>
          <View style={styles.support}>
            <Text style={styles.sectionHeader} accessibilityRole="header">
              {s.aboutSupportHeader}
            </Text>
            <Pressable
              accessibilityRole={Platform.OS === 'ios' ? 'button' : EXTERNAL_LINK_ROLE}
              onPress={onDonate}
              style={({ pressed }) => [styles.donate, pressed && styles.pressed]}
            >
              <HeartIcon color={palette.onGreenText} size={24} strokeWidth={2.2} />
              <View style={styles.donateText}>
                <Text style={styles.donateTitle}>{s.donateTitle}</Text>
                <Text style={styles.donateSubtitle}>{s.donateSubtitle}</Text>
              </View>
            </Pressable>
            <RowGroup>
              {isApkShareAvailable ? (
                <SettingRow
                  icon={ShareIcon}
                  title={s.shareApkTitle}
                  subtitle={s.shareApkSubtitle}
                  onPress={onShareApk}
                />
              ) : null}
              {isAppStoreShareAvailable ? (
                <SettingRow
                  icon={ShareIcon}
                  title={s.shareAppStoreTitle}
                  subtitle={s.shareAppStoreSubtitle}
                  onPress={onShareAppStore}
                />
              ) : null}
              <SettingRow
                icon={XIcon}
                title={s.mentionTitle}
                subtitle={s.mentionSubtitle}
                onPress={() => openUrl(AppConfig.X_MENTION_URL)}
                external
              />
            </RowGroup>
          </View>

          <View style={styles.support}>
            <Text style={styles.sectionHeader} accessibilityRole="header">
              {s.aboutFollowHeader}
            </Text>
            <View style={styles.socialRow}>
              {SOCIAL_LINKS.map(({ label, url, color, Icon }) => (
                <Pressable
                  key={url}
                  accessibilityRole={EXTERNAL_LINK_ROLE}
                  accessibilityLabel={label}
                  onPress={() => openUrl(url)}
                  style={({ pressed }) => [styles.socialButton, pressed && styles.pressed]}
                >
                  <Icon color={color} size={20} />
                </Pressable>
              ))}
            </View>
          </View>

          <RowGroup header={s.aboutLegalHeader}>
            <SettingRow
              icon={ShieldIcon}
              title={s.privacyPolicyTitle}
              onPress={() => openUrl(AppConfig.PRIVACY_URL)}
              external
            />
            <SettingRow
              icon={DocumentIcon}
              title={s.licensesSettingTitle}
              onPress={onOpenLicenses}
            />
          </RowGroup>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.screen,
  },
  content: {
    gap: 32,
    alignSelf: 'center',
  },
  sections: {
    gap: 24,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  wordmark: {
    color: palette.terminalGreen,
    fontFamily: monoFont,
    fontWeight: 'bold',
    fontSize: 22,
    textShadowColor: tokens.glowSoft,
    textShadowRadius: 10,
  },
  version: {
    color: palette.dimText,
    fontFamily: monoFont,
    fontSize: 13,
  },
  mission: {
    gap: 14,
  },
  missionLead: {
    ...type.screenTitle,
    lineHeight: 42,
    textAlign: 'auto',
  },
  missionBody: {
    ...type.paragraph,
    lineHeight: 24,
  },
  readMore: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    minHeight: 44,
  },
  readMoreLabel: {
    color: palette.terminalGreen,
    fontSize: 16,
    fontWeight: '600',
  },
  support: {
    gap: 10,
  },
  sectionHeader: {
    ...type.sectionHeader,
    paddingHorizontal: 4,
  },
  donate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: tokens.radiusMd,
    backgroundColor: palette.terminalGreen,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  donateText: {
    flex: 1,
    gap: 2,
  },
  donateTitle: {
    color: palette.onGreenText,
    fontSize: 17,
    fontWeight: '700',
  },
  donateSubtitle: {
    color: palette.onGreenText,
    fontSize: 13,
    lineHeight: 18,
  },
  // Seven links; the last ones wrap on a narrow phone instead of shrinking below a fingertip.
  socialRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  socialButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.radiusSm,
    backgroundColor: palette.panel,
    borderWidth: 1,
    borderColor: tokens.glassBorder,
  },
  pressed: {
    opacity: 0.7,
  },
});
