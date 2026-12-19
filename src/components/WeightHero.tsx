import React from 'react';
import { View } from 'react-native';
import type { SeriesPoint } from '../services/analytics/trends';
import type { Measurement, WeightUnit } from '../types';
import { useTheme } from '../theme/ThemeProvider';
import { formatRelative } from '../utils/date';
import { formatDelta, toDisplayWeight, weightUnitLabel } from '../utils/units';
import { Card } from './Card';
import { Icon } from './Icon';
import { Sparkline } from './Sparkline';
import { Text } from './Text';

interface Props {
  measurement: Measurement | null;
  previous: Measurement | null;
  unit: WeightUnit;
  series: SeriesPoint[];
}

export const WeightHero: React.FC<Props> = ({ measurement, previous, unit, series }) => {
  const { colors, space, radius } = useTheme();

  if (!measurement) {
    return (
      <Card>
        <Text variant="caption" tone="muted" weight="600">CURRENT WEIGHT</Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: space.sm }}>
          <Text variant="display" tone="faint" numeric>--.-</Text>
          <Text variant="h3" tone="faint">{weightUnitLabel(unit)}</Text>
        </View>
        <Text variant="body" tone="muted" style={{ marginTop: space.xs }}>
          Step on your scale to record a first reading.
        </Text>
      </Card>
    );
  }

  const deltaKg = previous ? measurement.weightKg - previous.weightKg : null;
  const rising = (deltaKg ?? 0) > 0.05;
  const falling = (deltaKg ?? 0) < -0.05;
  const deltaColor = deltaKg === null ? colors.textFaint : rising ? colors.high : falling ? colors.accent : colors.textMuted;

  const display = toDisplayWeight(measurement.weightKg, unit);
  const whole = Math.floor(display);
  const frac = Math.round((display - whole) * 10);

  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Text variant="caption" tone="muted" weight="600">CURRENT WEIGHT</Text>
        {measurement.manual && (
          <View style={{
            paddingHorizontal: 7, paddingVertical: 2,
            borderRadius: radius.sm, backgroundColor: colors.surfaceAlt,
          }}>
            <Text variant="micro" tone="faint" weight="700">MANUAL</Text>
          </View>
        )}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.md, marginTop: space.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
          <Text variant="display" numeric>{whole}</Text>
          <Text variant="h1" numeric tone="muted">.{frac}</Text>
          <Text variant="h3" tone="faint" style={{ marginLeft: 6 }}>{weightUnitLabel(unit)}</Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.sm }}>
        {deltaKg !== null && (
          <View style={{
            flexDirection: 'row', alignItems: 'center', gap: 4,
            backgroundColor: `${deltaColor}1A`,
            paddingHorizontal: space.sm, paddingVertical: 4,
            borderRadius: radius.pill,
          }}>
            <Icon
              name={rising ? 'trendUp' : falling ? 'trendDown' : 'minus'}
              size={13}
              color={deltaColor}
            />
            <Text variant="caption" style={{ color: deltaColor }} weight="700" numeric>
              {formatDelta(deltaKg, unit)} {weightUnitLabel(unit)}
            </Text>
          </View>
        )}
        <Text variant="caption" tone="faint">{formatRelative(measurement.timestamp)}</Text>
      </View>

      {series.length > 1 && (
        <View style={{ marginTop: space.lg, marginHorizontal: -space.xs }}>
          <Sparkline points={series} height={44} />
        </View>
      )}
    </Card>
  );
};
