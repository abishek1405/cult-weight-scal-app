import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Svg, { Circle, Path } from 'react-native-svg';

import { Button, Card, Icon, InfoBanner, MetricCard, Screen, Text } from '../components';
import { computeComposition } from '../services/analytics/bodyComposition';
import { getMeasurement } from '../services/database/measurements';
import { useMeasurementStore } from '../store/useMeasurementStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useTheme } from '../theme/ThemeProvider';
import { formatDateTime } from '../utils/date';
import { formatDelta, toDisplayWeight, weightUnitLabel } from '../utils/units';
import type { Measurement, MetricKey } from '../types';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'MeasurementResult'>;

const HIGHLIGHT: MetricKey[] = ['bmi', 'bodyFatPct', 'muscleMassKg', 'bodyWaterPct'];

export const MeasurementResultScreen: React.FC<Props> = ({ navigation, route }) => {
  const theme = useTheme();
  const { colors, space } = theme;
  const { measurementId, isNew } = route.params;

  const unit = useSettingsStore(s => s.settings.weightUnit);
  const measurements = useMeasurementStore(s => s.measurements);
  const [measurement, setMeasurement] = useState<Measurement | null>(
    () => measurements.find(m => m.id === measurementId) ?? null,
  );

  const tick = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    if (measurement) return;
    getMeasurement(measurementId).then(setMeasurement).catch(() => undefined);
  }, [measurementId, measurement]);

  useEffect(() => {
    Animated.sequence([
      Animated.spring(tick, { toValue: 1, friction: 5, tension: 70, useNativeDriver: true }),
      Animated.timing(rise, { toValue: 0, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, [tick, rise]);

  const composition = useMemo(
    () => (measurement ? computeComposition(measurement) : null),
    [measurement],
  );

  const previous = useMemo(() => {
    if (!measurement) return null;
    return measurements.find(m => m.timestamp < measurement.timestamp) ?? null;
  }, [measurements, measurement]);

  if (!measurement || !composition) {
    return (
      <Screen>
        <Text variant="body" tone="muted">Loading reading…</Text>
      </Screen>
    );
  }

  const deltaKg = previous ? measurement.weightKg - previous.weightKg : null;
  const display = toDisplayWeight(measurement.weightKg, unit);

  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: space.lg, marginTop: space.xxl }}>
        <Animated.View style={{ transform: [{ scale: tick }] }}>
          <Svg width={84} height={84} viewBox="0 0 84 84">
            <Circle cx="42" cy="42" r="40" fill={colors.accentSoft} />
            <Circle cx="42" cy="42" r="40" stroke={colors.accent} strokeWidth="2" fill="none" />
            <Path
              d="M26 43 L37 54 L58 31"
              stroke={colors.accent} strokeWidth="5"
              strokeLinecap="round" strokeLinejoin="round" fill="none"
            />
          </Svg>
        </Animated.View>

        <View style={{ alignItems: 'center', gap: 4 }}>
          <Text variant="h1" weight="800">
            {isNew === false ? 'Already recorded' : 'Measurement saved'}
          </Text>
          <Text variant="caption" tone="faint">{formatDateTime(measurement.timestamp)}</Text>
        </View>
      </View>

      <Animated.View style={{ transform: [{ translateY: rise }], marginTop: space.xxl }}>
        <Card>
          <View style={{ alignItems: 'center', gap: space.xs }}>
            <Text variant="caption" tone="muted" weight="600">WEIGHT</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
              <Text variant="display" numeric>{display.toFixed(1)}</Text>
              <Text variant="h2" tone="faint" style={{ marginLeft: 6 }}>{weightUnitLabel(unit)}</Text>
            </View>
            {deltaKg !== null && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <Icon
                  name={deltaKg > 0.05 ? 'trendUp' : deltaKg < -0.05 ? 'trendDown' : 'minus'}
                  size={14}
                  color={deltaKg > 0.05 ? colors.high : deltaKg < -0.05 ? colors.accent : colors.textMuted}
                />
                <Text variant="label" tone="muted" numeric>
                  {formatDelta(deltaKg, unit)} {weightUnitLabel(unit)} since last reading
                </Text>
              </View>
            )}
          </View>

          <View style={{
            flexDirection: 'row', justifyContent: 'space-around',
            marginTop: space.lg, paddingTop: space.lg,
            borderTopWidth: 1, borderTopColor: colors.border,
          }}>
            {[
              {
                label: 'IMPEDANCE',
                value: measurement.impedanceOhm !== null ? `${measurement.impedanceOhm} Ω` : 'Not sent',
                ok: measurement.impedanceOhm !== null,
              },
              {
                label: 'HEART RATE',
                value: measurement.heartRateBpm !== null ? `${measurement.heartRateBpm} bpm` : 'Not sent',
                ok: measurement.heartRateBpm !== null,
              },
            ].map(item => (
              <View key={item.label} style={{ alignItems: 'center', gap: 3 }}>
                <Text
                  variant="h3"
                  numeric
                  style={{ color: item.ok ? colors.text : colors.textFaint }}
                >
                  {item.value}
                </Text>
                <Text variant="micro" tone="faint">{item.label}</Text>
              </View>
            ))}
          </View>
        </Card>
      </Animated.View>

      {!composition.impedanceUsed && (
        <View style={{ marginTop: space.lg }}>
          <InfoBanner
            tone="warn"
            title="No bioimpedance in this reading"
            message="Muscle mass needs an impedance value. Step on again with bare, slightly damp feet covering all four electrodes."
          />
        </View>
      )}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.xl }}>
        {HIGHLIGHT.map(key => (
          <View key={key} style={{ width: '47.6%', flexGrow: 1 }}>
            <MetricCard result={composition.byKey[key]} compact />
          </View>
        ))}
      </View>

      <View style={{ gap: space.md, marginTop: space.xxl }}>
        <Button
          label="See full body composition"
          icon="user"
          full
          onPress={() => navigation.replace('BodyComposition', { measurementId: measurement.id })}
        />
        <Button
          label="Back to dashboard"
          variant="secondary"
          full
          onPress={() => navigation.navigate('Main', { tab: 'dashboard' })}
        />
      </View>
    </Screen>
  );
};
