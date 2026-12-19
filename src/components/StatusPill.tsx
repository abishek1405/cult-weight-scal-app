import React from 'react';
import { Pressable, View } from 'react-native';
import type { BleConnectionState } from '../types/ble';
import { useTheme } from '../theme/ThemeProvider';
import { Icon } from './Icon';
import { Text } from './Text';

const LABEL: Record<BleConnectionState, string> = {
  idle: 'Not connected',
  scanning: 'Scanning',
  connecting: 'Connecting',
  discovering: 'Discovering',
  subscribed: 'Connected',
  measuring: 'Measuring',
  disconnected: 'Disconnected',
  error: 'Bluetooth error',
};

export const StatusPill: React.FC<{
  state: BleConnectionState;
  onPress?: () => void;
  compact?: boolean;
}> = ({ state, onPress, compact }) => {
  const { colors, radius, space } = useTheme();

  const color =
    state === 'subscribed' || state === 'measuring' ? colors.accent
    : state === 'error' || state === 'disconnected' ? colors.danger
    : state === 'idle' ? colors.textFaint
    : colors.warn;

  const content = (
    <View
      style={{
        flexDirection: 'row', alignItems: 'center', gap: 6,
        paddingHorizontal: compact ? space.sm : space.md,
        paddingVertical: compact ? 5 : 7,
        borderRadius: radius.pill,
        backgroundColor: `${color}1A`,
        borderWidth: 1,
        borderColor: `${color}3A`,
      }}
    >
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
      {!compact && <Icon name="bluetooth" size={13} color={color} />}
      <Text variant="caption" style={{ color }} weight="700">{LABEL[state]}</Text>
    </View>
  );

  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}>
      {content}
    </Pressable>
  );
};
