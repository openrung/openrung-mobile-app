/**
 * Debug console screen. 1:1 port of the production OpenRungDebugScreen:
 * header row, flex-1 console panel with "> line" entries and the last error
 * as "! error". Additionally shows a dim "[mock native module]" notice when
 * the JS fallback simulator is active. On a build with over-the-air UI
 * bundles it also carries the preview switch (docs/OTA_BUNDLES.md).
 */
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConsolePanel } from '../components/ConsolePanel';
import { ScreenHeader } from '../components/ScreenHeader';
import { TerminalSwitch } from '../components/TerminalSwitch';
import { nativeErrorText, useStrings } from '../i18n';
import { edgePadding, layout } from '../layout';
import { otaStatus, setOtaCanaryEnabled, type OtaStatus } from '../native/OpenRungOta';
import { isMock } from '../native/OpenRungVpn';
import { useVpnState } from '../state/useVpnState';
import { monoFont, palette } from '../theme';

export interface DebugScreenProps {
  onBack: () => void;
}

export function DebugScreen({ onBack }: DebugScreenProps): React.JSX.Element {
  const s = useStrings();
  const insets = useSafeAreaInsets();
  const { state } = useVpnState();
  const [ota, setOta] = useState<OtaStatus | null>(null);

  useEffect(() => {
    let mounted = true;
    otaStatus()
      .then(status => {
        if (mounted) {
          setOta(status);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const onTogglePreview = (enabled: boolean): void => {
    setOtaCanaryEnabled(enabled)
      .then(stored => {
        if (stored !== null) {
          setOta(current => (current === null ? current : { ...current, canaryEnabled: stored }));
        }
      })
      .catch(() => {});
  };

  return (
    <View style={[styles.root, edgePadding(insets, 20)]}>
      <View style={[styles.content, layout.column]}>
        <ScreenHeader title={s.debugTitle} onBack={onBack} />

        {ota !== null ? (
          <View style={styles.otaRow}>
            <View style={styles.otaText}>
              <Text style={styles.otaLabel}>{s.debugOtaPreview}</Text>
              <Text style={styles.otaDetail}>{otaDetail(ota)}</Text>
            </View>
            <TerminalSwitch value={ota.canaryEnabled} onChange={onTogglePreview} />
          </View>
        ) : null}

        <ConsolePanel
          logLines={state.native.logLines}
          lastError={nativeErrorText(s, state.native.lastError, state.native.lastErrorCode)}
          showMockNotice={isMock}
          style={styles.console}
        />
      </View>
    </View>
  );
}

/** Build and bundle revisions, in the console's own untranslated register. */
function otaDetail(status: OtaStatus): string {
  const running = status.runningSeq === null ? 'built-in' : `r${status.runningSeq}`;
  const pending = status.pendingSeq === null ? '' : ` · next r${status.pendingSeq}`;
  return `${status.build} · ui ${running}${pending}`;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.screen,
  },
  content: {
    flex: 1,
    gap: 16,
  },
  console: {
    flex: 1,
  },
  otaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  otaText: {
    flex: 1,
    gap: 2,
  },
  otaLabel: {
    color: palette.terminalGreen,
    fontFamily: monoFont,
    fontSize: 14,
  },
  otaDetail: {
    color: palette.terminalGreen,
    fontFamily: monoFont,
    fontSize: 12,
    opacity: 0.6,
  },
});
