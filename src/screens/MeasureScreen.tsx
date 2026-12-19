import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { Button, Card, Header, Icon, InfoBanner, RingProgress, Screen, Text } from '../components';
import { useBleStore } from '../store/useBleStore';
import { useMeasurementStore } from '../store/useMeasurementStore';
import { useProfileStore } from '../store/useProfileStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useTheme } from '../theme/ThemeProvider';
import { ageFromBirthDate } from '../utils/date';
import { toDisplayWeight, weightUnitLabel } from '../utils/units';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Measure'>;

type Stage =
  | 'permission'
  | 'connecting'
  | 'waiting'
  | 'weighing'
  | 'analysing'
  | 'saving'
  | 'error';

const STAGE_COPY: Record<Stage, { title: string; body: string }> = {
  permission: {
    title: 'Bluetooth permission',
    body: 'Android needs permission to find nearby devices before SmartScale can reach your scale.',
  },
  connecting: {
    title: 'Connecting to your scale',
    body: 'Place the scale on a hard, flat surface. Tap it or step on briefly to wake it up.',
  },
  waiting: {
    title: 'Step on barefoot',
    body: 'Stand still with bare feet covering the metal electrodes. Socks block the impedance reading.',
  },
  weighing: {
    title: 'Hold still',
    body: 'Keep your weight evenly balanced while the reading settles.',
  },
  analysing: {
    title: 'Body analysis',
    body: 'The scale is measuring bioimpedance and heart rate. Stay on until it finishes.',
  },
  saving: { title: 'Saving', body: 'Writing the reading to your local history.' },
  error: { title: 'Measurement problem', body: 'Something interrupted the measurement.' },
};

export const MeasureScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const { colors, space } = theme;

  const profile = useProfileStore(s => s.activeProfile);
  const unit = useSettingsStore(s => s.settings.weightUnit);
  const lastDeviceId = useSettingsStore(s => s.settings.lastDeviceId);
  const addMeasurement = useMeasurementStore(s => s.add);

  const {
    connection, live, lastCompleted, error, connectedDevice,
    requestPermissions, connect, disconnect, consumeCompleted, clearError, finaliseMeasurement,
  } = useBleStore();

  const [stage, setStage] = useState<Stage>('permission');
  const [saveError, setSaveError] = useState<string | null>(null);
  const startedAt = useRef(Date.now());
  const pulse = useRef(new Animated.Value(0)).current;
  const handled = useRef(false);

  // ------------------------------------------------------------- animation
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  // ------------------------------------------------------- connect on open
  const begin = useCallback(async () => {
    clearError();
    setSaveError(null);
    const permission = await requestPermissions();
    if (!permission.ok) { setStage('permission'); return; }

    if (connection === 'subscribed' || connection === 'measuring') { setStage('waiting'); return; }

    setStage('connecting');
    if (!lastDeviceId) {
      navigation.replace('Scanner', { purpose: 'measure' });
      return;
    }
    const ok = await connect(lastDeviceId);
    setStage(ok ? 'waiting' : 'error');
  }, [clearError, connect, connection, lastDeviceId, navigation, requestPermissions]);

  useEffect(() => {
    begin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ------------------------------------------------------------ stage sync
  useEffect(() => {
    if (stage === 'saving') return;
    if (error) { setStage('error'); return; }
    if (!live) return;
    if (live.impedanceOhm !== null || live.phase === 'body') setStage('analysing');
    else if (live.weightStable) setStage('analysing');
    else setStage('weighing');
  }, [live, error, stage]);

  // --------------------------------------------------------- save on complete
  useEffect(() => {
    if (!lastCompleted || handled.current || !profile) return;
    handled.current = true;
    setStage('saving');

    (async () => {
      try {
        const reading = lastCompleted.reading;
        const result = await addMeasurement({
          profileId: profile.id,
          timestamp: reading.timestamp,
          weightKg: reading.weightKg,
          impedanceOhm: reading.impedanceOhm,
          heartRateBpm: reading.heartRateBpm,
          deviceId: reading.deviceId,
          deviceName: reading.deviceName,
          adapterId: reading.adapterId,
          rawFrames: reading.rawFrames,
          manual: false,
          ageYears: ageFromBirthDate(profile.birthDate),
          sex: profile.sex,
          heightCm: profile.heightCm,
        });
        consumeCompleted();
        navigation.replace('MeasurementResult', {
          measurementId: result.measurement.id,
          isNew: result.status === 'inserted',
        });
      } catch (e) {
        handled.current = false;
        setSaveError(e instanceof Error ? e.message : 'Could not save the measurement');
        setStage('error');
      }
    })();
  }, [lastCompleted, profile, addMeasurement, consumeCompleted, navigation]);

  // ------------------------------------------------------------------ view
  const elapsed = Date.now() - startedAt.current;
  const progress = useMemo(() => {
    if (stage === 'analysing') return 0.75;
    if (stage === 'weighing') return 0.45;
    if (stage === 'waiting') return 0.2;
    if (stage === 'connecting') return 0.08;
    if (stage === 'saving') return 0.95;
    return 0;
  }, [stage]);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const glow = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.12, 0.3] });

  const copy = STAGE_COPY[stage];
  const liveWeight = live ? toDisplayWeight(live.weightKg, unit) : null;

  const onCancel = async () => {
    await disconnect();
    navigation.goBack();
  };

  return (
    <Screen scroll={false}>
      <Header title="Measure" onBack={onCancel} subtitle={connectedDevice?.name ?? 'Not connected'} />

      <View style={{ flex: 1, flexShrink: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg }}>
        <Animated.View style={{ transform: [{ scale }] }}>
          <RingProgress progress={progress} size={220} thickness={11}>
            <Animated.View
              style={{
                position: 'absolute', width: 198, height: 198, borderRadius: 99,
                backgroundColor: colors.accent, opacity: glow,
              }}
            />
            <View style={{ alignItems: 'center', gap: 2 }}>
              {liveWeight !== null ? (
                <>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                    <Text variant="display" numeric style={{ fontSize: 50 }}>
                      {liveWeight.toFixed(1)}
                    </Text>
                    <Text variant="h3" tone="faint" style={{ marginLeft: 4 }}>
                      {weightUnitLabel(unit)}
                    </Text>
                  </View>
                  <Text variant="caption" tone={live?.weightStable ? 'accent' : 'faint'} weight="700">
                    {live?.weightStable ? 'WEIGHT LOCKED' : 'SETTLING…'}
                  </Text>
                </>
              ) : (
                <>
                  <Icon name="scale" size={38} color={colors.accent} />
                  <Text variant="caption" tone="faint" weight="700" style={{ marginTop: 6 }}>
                    WAITING FOR DATA
                  </Text>
                </>
              )}
            </View>
          </RingProgress>
        </Animated.View>

        <View style={{ alignItems: 'center', gap: 6, paddingHorizontal: space.lg }}>
          <Text variant="h2" align="center">{copy.title}</Text>
          <Text variant="body" tone="muted" align="center" style={{ maxWidth: 320 }}>
            {saveError ?? error?.message ?? copy.body}
          </Text>
          {error?.hint && (
            <Text variant="caption" tone="faint" align="center" style={{ maxWidth: 320 }}>
              {error.hint}
            </Text>
          )}
        </View>

        {live && (
          <Card style={{ alignSelf: 'stretch' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {[
                { label: 'IMPEDANCE', value: live.impedanceOhm !== null ? `${live.impedanceOhm} Ω` : '—' },
                { label: 'HEART RATE', value: live.heartRateBpm !== null ? `${live.heartRateBpm} bpm` : '—' },
                { label: 'PHASE', value: (live.phase ?? '—').toUpperCase() },
              ].map(item => (
                <View key={item.label} style={{ alignItems: 'center', flex: 1, gap: 3 }}>
                  <Text variant="label" weight="700" numeric>{item.value}</Text>
                  <Text variant="micro" tone="faint">{item.label}</Text>
                </View>
              ))}
            </View>
          </Card>
        )}
      </View>

      <View style={{ gap: space.md, paddingBottom: space.lg }}>
        {stage === 'error' && (
          <InfoBanner
            tone="danger"
            title={error?.message ?? saveError ?? 'Measurement failed'}
            message={error?.hint ?? 'Wake the scale by stepping on it, then retry.'}
          />
        )}

        {stage === 'analysing' && live?.weightStable && (
          <Button
            label="Finish now with this reading"
            variant="secondary"
            full
            onPress={finaliseMeasurement}
          />
        )}

        {(stage === 'error' || stage === 'permission') && (
          <Button label="Try again" icon="refresh" full onPress={begin} />
        )}

        {stage !== 'saving' && (
          <Button label="Cancel" variant="ghost" full onPress={onCancel} />
        )}

        {elapsed > 0 && stage === 'waiting' && (
          <Text variant="caption" tone="faint" align="center">
            These scales sleep quickly. If nothing happens, step off and on again.
          </Text>
        )}
      </View>
    </Screen>
  );
};
