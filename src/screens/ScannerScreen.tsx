import React, { useEffect } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { State as BleAdapterState } from 'react-native-ble-plx';

import {
  Button, Card, Header, Icon, InfoBanner, Screen, SegmentedControl, Text,
} from '../components';
import { useBleStore } from '../store/useBleStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useTheme } from '../theme/ThemeProvider';
import { shortUuid } from '../utils/format';
import type { DiscoveredDevice } from '../types/ble';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Scanner'>;

export const ScannerScreen: React.FC<Props> = ({ navigation, route }) => {
  const theme = useTheme();
  const { colors, space, radius } = theme;
  const purpose = route.params?.purpose ?? 'manage';

  const {
    devices, scanning, connection, adapterState, connectedDevice, error,
    startScan, stopScan, connect, disconnect, clearError,
  } = useBleStore();

  const setSetting = useSettingsStore(s => s.set);
  const lastDeviceId = useSettingsStore(s => s.settings.lastDeviceId);

  const [filterKnown, setFilterKnown] = React.useState<'all' | 'scales'>('all');
  const [connectingId, setConnectingId] = React.useState<string | null>(null);

  useEffect(() => {
    startScan(filterKnown === 'scales');
    return () => stopScan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKnown]);

  const onConnect = async (device: DiscoveredDevice) => {
    setConnectingId(device.id);
    stopScan();
    const ok = await connect(device.id);
    setConnectingId(null);
    if (!ok) return;

    await setSetting('lastDeviceId', device.id);
    await setSetting('lastDeviceName', device.name ?? device.localName ?? null);

    if (purpose === 'measure') navigation.replace('Measure');
  };

  const bluetoothOff = adapterState === BleAdapterState.PoweredOff;

  const recognised = devices.filter(d => d.adapterId);
  const others = devices.filter(d => !d.adapterId);

  return (
    <Screen>
      <Header
        title="Find your scale"
        subtitle={scanning ? 'Scanning for nearby devices…' : `${devices.length} device${devices.length === 1 ? '' : 's'} found`}
        onBack={() => navigation.goBack()}
        right={{ icon: 'terminal', onPress: () => navigation.navigate('BleDebug'), label: 'Bluetooth debug' }}
      />

      {bluetoothOff && (
        <View style={{ marginBottom: space.lg }}>
          <InfoBanner
            tone="danger"
            icon="bluetooth"
            title="Bluetooth is off"
            message="Switch Bluetooth on in your phone's quick settings, then scan again."
          />
        </View>
      )}

      {error && (
        <View style={{ marginBottom: space.lg }}>
          <InfoBanner
            tone="danger"
            title={error.message}
            message={error.hint ?? 'Try scanning again.'}
            onDismiss={clearError}
          />
        </View>
      )}

      {connectedDevice && (
        <View style={{ marginBottom: space.lg }}>
          <Card tone="accent">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <View style={{
                width: 40, height: 40, borderRadius: radius.md,
                backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center',
              }}>
                <Icon name="bluetooth" size={18} color={colors.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="label" weight="700">{connectedDevice.name ?? 'Connected device'}</Text>
                <Text variant="caption" tone="faint">{connectedDevice.id}</Text>
              </View>
              <Button label="Disconnect" size="sm" variant="secondary" onPress={disconnect} />
            </View>
            {purpose === 'manage' && (
              <Button
                label="Start a measurement"
                icon="scale"
                full
                style={{ marginTop: space.md }}
                onPress={() => navigation.navigate('Measure')}
              />
            )}
          </Card>
        </View>
      )}

      <View style={{ marginBottom: space.lg }}>
        <SegmentedControl
          size="sm"
          value={filterKnown}
          onChange={setFilterKnown}
          options={[
            { value: 'all', label: 'All devices' },
            { value: 'scales', label: 'Known scales only' },
          ]}
        />
        <Text variant="caption" tone="faint" style={{ marginTop: 6 }}>
          Cult scales do not always put their service UUID in the advertisement, so the
          unfiltered list is the reliable one.
        </Text>
      </View>

      {recognised.length > 0 && (
        <>
          <Text variant="caption" tone="accent" weight="700" style={{ marginBottom: space.sm }}>
            RECOGNISED SCALES
          </Text>
          <View style={{ gap: space.sm, marginBottom: space.xl }}>
            {recognised.map(d => (
              <DeviceRow
                key={d.id}
                device={d}
                highlight
                remembered={d.id === lastDeviceId}
                connecting={connectingId === d.id}
                connected={connectedDevice?.id === d.id}
                onPress={() => onConnect(d)}
              />
            ))}
          </View>
        </>
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.sm }}>
        <Text variant="caption" tone="muted" weight="700">
          {recognised.length > 0 ? 'OTHER NEARBY DEVICES' : 'NEARBY DEVICES'}
        </Text>
        {scanning && <ActivityIndicator size="small" color={colors.accent} />}
      </View>

      {others.length === 0 && !scanning && (
        <Card>
          <Text variant="body" tone="muted">
            Nothing found. Step on the scale to wake it up — these scales only advertise for a
            few seconds after they sense weight — then scan again.
          </Text>
        </Card>
      )}

      <View style={{ gap: space.sm }}>
        {others.map(d => (
          <DeviceRow
            key={d.id}
            device={d}
            remembered={d.id === lastDeviceId}
            connecting={connectingId === d.id}
            connected={connectedDevice?.id === d.id}
            onPress={() => onConnect(d)}
          />
        ))}
      </View>

      <View style={{ flexDirection: 'row', gap: space.md, marginTop: space.xl }}>
        <Button
          label={scanning ? 'Stop scanning' : 'Scan again'}
          icon={scanning ? 'close' : 'refresh'}
          variant="secondary"
          onPress={() => (scanning ? stopScan() : startScan(filterKnown === 'scales'))}
          style={{ flex: 1 }}
          full
        />
      </View>

      <View style={{ marginTop: space.lg }}>
        <InfoBanner
          icon="info"
          message={
            connection === 'subscribed'
              ? 'Connected and listening for measurement frames.'
              : 'If your scale never appears, open Bluetooth Debug and connect in raw capture mode to inspect what it advertises.'
          }
          actionLabel="Open Bluetooth Debug"
          onAction={() => navigation.navigate('BleDebug')}
        />
      </View>
    </Screen>
  );
};

const DeviceRow: React.FC<{
  device: DiscoveredDevice;
  highlight?: boolean;
  remembered?: boolean;
  connecting?: boolean;
  connected?: boolean;
  onPress: () => void;
}> = ({ device, highlight, remembered, connecting, connected, onPress }) => {
  const { colors, space, radius } = useTheme();
  const name = device.name ?? device.localName ?? 'Unnamed device';
  const bars = signalBars(device.rssi);

  return (
    <Pressable onPress={onPress} disabled={connecting}>
      <View style={{
        flexDirection: 'row', alignItems: 'center', gap: space.md,
        padding: space.lg, borderRadius: radius.md,
        backgroundColor: highlight ? colors.accentSoft : colors.surface,
        borderWidth: 1,
        borderColor: highlight ? colors.accentGlow : colors.border,
      }}>
        <View style={{
          width: 38, height: 38, borderRadius: radius.sm,
          backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center',
        }}>
          <Icon name={highlight ? 'scale' : 'bluetooth'} size={17} color={highlight ? colors.accent : colors.textMuted} />
        </View>

        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text variant="body" weight="700" numberOfLines={1} style={{ flexShrink: 1 }}>{name}</Text>
            {remembered && (
              <View style={{ paddingHorizontal: 5, paddingVertical: 1, borderRadius: 5, backgroundColor: colors.surfaceAlt }}>
                <Text variant="micro" tone="faint" weight="700">LAST USED</Text>
              </View>
            )}
          </View>
          <Text variant="caption" tone="faint" numberOfLines={1}>{device.id}</Text>
          {device.adapterLabel && (
            <Text variant="caption" tone="accent" weight="600">{device.adapterLabel}</Text>
          )}
          {device.serviceUUIDs.length > 0 && (
            <Text variant="micro" tone="faint" numberOfLines={1}>
              {device.serviceUUIDs.map(shortUuid).join(' · ')}
            </Text>
          )}
        </View>

        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          {connecting ? (
            <ActivityIndicator size="small" color={colors.accent} />
          ) : connected ? (
            <Icon name="check" size={18} color={colors.accent} />
          ) : (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 14 }}>
                {[5, 9, 13].map((h, i) => (
                  <View
                    key={h}
                    style={{
                      width: 3, height: h, borderRadius: 1.5,
                      backgroundColor: i < bars ? colors.accent : colors.surfaceAlt,
                    }}
                  />
                ))}
              </View>
              {device.rssi !== null && (
                <Text variant="micro" tone="faint" numeric>{device.rssi} dBm</Text>
              )}
            </>
          )}
        </View>
      </View>
    </Pressable>
  );
};

const signalBars = (rssi: number | null) => {
  if (rssi === null) return 0;
  if (rssi > -60) return 3;
  if (rssi > -75) return 2;
  if (rssi > -90) return 1;
  return 0;
};
