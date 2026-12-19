import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { Button, Card, Header, Icon, InfoBanner, Screen, SectionHeader, Text } from '../components';
import { CULT, CULT_CF } from '../constants/protocol';
import { adapters } from '../services/bluetooth/adapters';
import { bleLogger } from '../services/bluetooth/logger';
import { shareText } from '../services/export/fileExport';
import { useBleStore } from '../store/useBleStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useTheme } from '../theme/ThemeProvider';
import { shortUuid } from '../utils/format';
import type { BleLogLevel } from '../types/ble';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'BleDebug'>;

const LEVELS: Array<{ key: BleLogLevel | 'all'; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'rx', label: 'RX' },
  { key: 'tx', label: 'TX' },
  { key: 'info', label: 'Info' },
  { key: 'warn', label: 'Warn' },
  { key: 'error', label: 'Error' },
];

export const BleDebugScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const { colors, space, radius } = theme;

  const {
    logs, gatt, connectedDevice, connection, activeAdapterId, adapterState,
    connect, disconnect, clearLogs,
  } = useBleStore();
  const lastDeviceId = useSettingsStore(s => s.settings.lastDeviceId);

  const [filter, setFilter] = useState<BleLogLevel | 'all'>('all');
  const [expandGatt, setExpandGatt] = useState(true);

  const visible = useMemo(
    () => (filter === 'all' ? logs : logs.filter(l => l.level === filter)),
    [logs, filter],
  );

  const adapter = adapters.find(a => a.id === activeAdapterId);

  const onShare = async () => {
    const text = bleLogger.toText();
    if (!text) { Alert.alert('Nothing to share', 'The log is empty.'); return; }
    await shareText('SmartScale BLE log', text);
  };

  const onCaptureConnect = async () => {
    if (!lastDeviceId) {
      Alert.alert('No device selected', 'Pick a device in the scanner first.');
      navigation.navigate('Scanner', { purpose: 'manage' });
      return;
    }
    await disconnect();
    await connect(lastDeviceId, 'capture');
  };

  const levelColor = (level: BleLogLevel) =>
    level === 'rx' ? colors.accent
    : level === 'tx' ? colors.info
    : level === 'warn' ? colors.warn
    : level === 'error' ? colors.danger
    : colors.textMuted;

  return (
    <Screen>
      <Header
        title="Bluetooth debug"
        subtitle={`${logs.length} log entries · adapter ${adapterState}`}
        onBack={() => navigation.goBack()}
        right={{ icon: 'share', onPress: onShare, label: 'Share log' }}
      />

      <Card>
        <View style={{ gap: space.sm }}>
          <Row label="Connection" value={connection} />
          <Row label="Device name" value={connectedDevice?.name ?? '—'} />
          <Row label="Device id" value={connectedDevice?.id ?? lastDeviceId ?? '—'} mono />
          <Row label="Adapter in use" value={adapter?.label ?? '—'} />
          <Row label="Services discovered" value={String(gatt.length)} />
          <Row
            label="Characteristics"
            value={String(gatt.reduce((n, s) => n + s.characteristics.length, 0))}
          />
        </View>

        <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.lg }}>
          <Button
            label="Raw capture connect"
            size="sm"
            variant="secondary"
            icon="terminal"
            onPress={onCaptureConnect}
            style={{ flex: 1 }}
          />
          <Button label="Disconnect" size="sm" variant="ghost" onPress={disconnect} />
        </View>
      </Card>

      <View style={{ marginTop: space.lg }}>
        <InfoBanner
          icon="info"
          title="Raw capture mode"
          message="Connects and subscribes to every notifiable characteristic without interpreting anything. Use it on a scale SmartScale does not recognise, then share the log to work out its frame layout."
        />
      </View>

      {/* --------------------------------------------------------- GATT table */}
      <SectionHeader
        title="GATT table"
        action={expandGatt ? 'Collapse' : 'Expand'}
        onAction={() => setExpandGatt(e => !e)}
      />
      {gatt.length === 0 ? (
        <Card>
          <Text variant="body" tone="muted">
            Connect to a device to discover its services and characteristics.
          </Text>
        </Card>
      ) : (
        expandGatt && (
          <View style={{ gap: space.sm }}>
            {gatt.map(service => (
              <Card key={service.uuid} padded={false}>
                <View style={{ padding: space.lg, gap: space.sm }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                    <Icon name="shield" size={14} color={colors.accent} />
                    <Text variant="label" weight="700">Service {shortUuid(service.uuid)}</Text>
                  </View>
                  <Text variant="mono" tone="faint">{service.uuid}</Text>

                  <View style={{ gap: 6, marginTop: space.xs }}>
                    {service.characteristics.map(c => (
                      <View
                        key={c.uuid}
                        style={{
                          backgroundColor: colors.surfaceAlt,
                          borderRadius: radius.sm,
                          padding: space.sm,
                          gap: 4,
                        }}
                      >
                        <Text variant="mono" style={{ color: colors.text }}>{c.uuid}</Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                          {[
                            ['READ', c.isReadable],
                            ['WRITE', c.isWritableWithResponse],
                            ['WRITE-NR', c.isWritableWithoutResponse],
                            ['NOTIFY', c.isNotifiable],
                            ['INDICATE', c.isIndicatable],
                          ]
                            .filter(([, on]) => on)
                            .map(([tag]) => (
                              <View
                                key={tag as string}
                                style={{
                                  paddingHorizontal: 5, paddingVertical: 1,
                                  borderRadius: 4, backgroundColor: colors.accentSoft,
                                }}
                              >
                                <Text variant="micro" style={{ color: colors.accent }} weight="700">
                                  {tag as string}
                                </Text>
                              </View>
                            ))}
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              </Card>
            ))}
          </View>
        )
      )}

      {/* ------------------------------------------------------------- the log */}
      <SectionHeader title="Live log" action="Clear" onAction={clearLogs} />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 6 }}
        style={{ marginBottom: space.md }}
      >
        {LEVELS.map(l => {
          const active = filter === l.key;
          return (
            <Pressable key={l.key} onPress={() => setFilter(l.key)}>
              <View style={{
                paddingHorizontal: space.md, paddingVertical: 5,
                borderRadius: radius.pill,
                backgroundColor: active ? colors.accent : colors.surface,
                borderWidth: 1, borderColor: active ? colors.accent : colors.border,
              }}>
                <Text variant="caption" weight="700" style={{ color: active ? colors.onAccent : colors.textMuted }}>
                  {l.label}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      <Card padded={false}>
        <View style={{ padding: space.md, gap: space.sm }}>
          {visible.length === 0 && (
            <Text variant="caption" tone="faint">No entries at this level yet.</Text>
          )}
          {visible.slice(0, 120).map(entry => (
            <View
              key={entry.id}
              style={{
                borderLeftWidth: 2,
                borderLeftColor: levelColor(entry.level),
                paddingLeft: space.sm,
                gap: 2,
              }}
            >
              <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
                <Text variant="micro" tone="faint" numeric>
                  {new Date(entry.at).toISOString().slice(11, 23)}
                </Text>
                <Text variant="micro" weight="700" style={{ color: levelColor(entry.level) }}>
                  {entry.level.toUpperCase()}
                </Text>
              </View>
              <Text variant="caption" tone="muted">{entry.message}</Text>
              {entry.hex && (
                <Text variant="mono" style={{ color: colors.accent }} selectable>{entry.hex}</Text>
              )}
              {entry.detail && <Text variant="micro" tone="faint">{entry.detail}</Text>}
            </View>
          ))}
          {visible.length > 120 && (
            <Text variant="caption" tone="faint">
              Showing the newest 120 of {visible.length}. Share the log for the full buffer.
            </Text>
          )}
        </View>
      </Card>

      {/* ------------------------------------------------------ protocol notes */}
      <SectionHeader title="Cult frame reference" subtitle="What SmartScale expects on FFF4" />
      <Card>
        <View style={{ gap: space.sm }}>
          <Row label="Service" value={shortUuid(CULT.SERVICE)} mono />
          <Row label="Notify characteristic" value={shortUuid(CULT.NOTIFY_CHAR)} mono />
          <Row label="Command characteristic" value={`${shortUuid(CULT.WRITE_CHAR)} (unused)`} mono />
          <View style={{ height: 1, backgroundColor: colors.border, marginVertical: space.xs }} />
          {[
            [`byte ${CULT_CF.OFF_MARKER}`, 'marker, always 0xCF'],
            [`byte ${CULT_CF.OFF_HEART_RATE}`, 'heart rate, bpm (body phase)'],
            [`byte ${CULT_CF.OFF_UNDECODED}`, 'undecoded — never read'],
            [`bytes ${CULT_CF.OFF_WEIGHT}-4`, 'weight, uint16 LE / 100 = kg'],
            [`bytes ${CULT_CF.OFF_IMPEDANCE}-6`, 'impedance, uint16 LE, ohms'],
            [`bytes ${CULT_CF.OFF_RESERVED}-8`, 'reserved'],
            [`byte ${CULT_CF.OFF_PHASE}`, '0x01 live weighing, 0x00 body analysis'],
            [`byte ${CULT_CF.OFF_CHECKSUM}`, 'XOR of bytes 0-9'],
          ].map(([k, v]) => (
            <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
              <Text variant="mono" style={{ color: colors.accent }}>{k}</Text>
              <Text variant="caption" tone="muted" style={{ flex: 1, textAlign: 'right' }}>{v}</Text>
            </View>
          ))}
        </View>
      </Card>

      <View style={{ marginTop: space.lg }}>
        <InfoBanner
          tone="warn"
          icon="alert"
          title="Byte 2 is deliberately ignored"
          message="One community project calls it unit/status flags; three others, including every working implementation, leave it undecoded. Rather than guess, SmartScale logs it and never acts on it."
        />
      </View>
    </Screen>
  );
};

const Row: React.FC<{ label: string; value: string; mono?: boolean }> = ({ label, value, mono }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
    <Text variant="caption" tone="muted">{label}</Text>
    <Text
      variant={mono ? 'mono' : 'caption'}
      weight={mono ? undefined : '700'}
      style={{ flexShrink: 1, textAlign: 'right' }}
      numberOfLines={1}
    >
      {value}
    </Text>
  </View>
);
