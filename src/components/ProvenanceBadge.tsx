import React from 'react';
import { View } from 'react-native';
import type { Provenance } from '../types';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from './Text';

const LABEL: Record<Provenance, string> = {
  measured: 'MEASURED',
  calculated: 'CALCULATED',
  estimated: 'ESTIMATED',
  unavailable: 'UNAVAILABLE',
};

/**
 * The honesty badge. Every metric in the app carries one, so a user can always
 * tell a sensor reading from a regression estimate at a glance.
 */
export const ProvenanceBadge: React.FC<{ provenance: Provenance; compact?: boolean }> = ({
  provenance,
  compact,
}) => {
  const { colors, radius } = useTheme();

  const color =
    provenance === 'measured' ? colors.accent
    : provenance === 'calculated' ? colors.info
    : provenance === 'estimated' ? colors.warn
    : colors.textFaint;

  const bg =
    provenance === 'measured' ? colors.accentSoft
    : provenance === 'calculated' ? 'rgba(90,169,255,0.13)'
    : provenance === 'estimated' ? 'rgba(255,182,77,0.13)'
    : 'rgba(128,128,128,0.12)';

  return (
    <View
      style={{
        alignSelf: 'flex-start',
        backgroundColor: bg,
        borderRadius: radius.sm,
        paddingHorizontal: compact ? 5 : 7,
        paddingVertical: compact ? 2 : 3,
      }}
    >
      <Text variant="micro" style={{ color, fontSize: compact ? 8 : 9 }} weight="800">
        {LABEL[provenance]}
      </Text>
    </View>
  );
};
