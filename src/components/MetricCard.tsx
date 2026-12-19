import React from 'react';
import { Pressable, View } from 'react-native';
import { METRICS } from '../constants/metrics';
import type { MetricResult } from '../types';
import { toneColor, type Theme } from '../theme';
import { useTheme } from '../theme/ThemeProvider';
import { Card } from './Card';
import { Icon, type IconName } from './Icon';
import { ProvenanceBadge } from './ProvenanceBadge';
import { Text } from './Text';

const ICONS: Partial<Record<string, IconName>> = {
  bmi: 'target',
  bodyFatPct: 'droplet',
  muscleMassKg: 'zap',
  visceralFat: 'shield',
  boneMassKg: 'bone',
  bodyWaterPct: 'droplet',
  proteinPct: 'activity',
  bmr: 'flame',
  heartRate: 'heart',
  impedance: 'zap',
  leanBodyMassKg: 'activity',
  fatMassKg: 'droplet',
  standardWeightKg: 'ruler',
  obesityPct: 'target',
  bodyType: 'user',
  subcutaneousFatPct: 'droplet',
  weight: 'scale',
};

interface Props {
  result: MetricResult;
  onPress?: () => void;
  compact?: boolean;
}

export const MetricCard: React.FC<Props> = ({ result, onPress, compact }) => {
  const theme = useTheme();
  const descriptor = METRICS[result.key];
  const available = result.provenance !== 'unavailable';
  const accent = accentFor(theme, result);

  const body = (
    <Card padded={false} tone={available ? 'default' : 'default'}>
      <View style={{ padding: compact ? theme.space.md : theme.space.lg, gap: theme.space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View
            style={{
              width: 30, height: 30, borderRadius: 10,
              backgroundColor: available ? `${accent}1F` : theme.colors.surfaceAlt,
              alignItems: 'center', justifyContent: 'center',
            }}
          >
            <Icon
              name={ICONS[result.key] ?? 'activity'}
              size={15}
              color={available ? accent : theme.colors.textFaint}
            />
          </View>
          <ProvenanceBadge provenance={result.provenance} compact />
        </View>

        <Text variant="caption" tone="muted" numberOfLines={1}>
          {descriptor.short}
        </Text>

        {available ? (
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 }}>
            <Text variant="h1" numeric style={{ color: theme.colors.text }}>
              {result.text ?? formatValue(result)}
            </Text>
            {descriptor.unit !== '' && result.text === null && (
              <Text variant="label" tone="faint">{descriptor.unit}</Text>
            )}
          </View>
        ) : (
          <Text variant="h3" tone="faint">Not available</Text>
        )}

        {available && result.band ? (
          <Text variant="caption" style={{ color: toneColor(theme, result.band.tone) }}>
            {result.band.label}
          </Text>
        ) : (
          <Text variant="caption" tone="faint" numberOfLines={2}>
            {result.source}
          </Text>
        )}
      </View>
    </Card>
  );

  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      {body}
    </Pressable>
  );
};

const formatValue = (r: MetricResult) =>
  r.value === null ? '--' : r.value.toFixed(METRICS[r.key].decimals);

const accentFor = (theme: Theme, r: MetricResult) =>
  r.band ? toneColor(theme, r.band.tone) : theme.colors.accent;
