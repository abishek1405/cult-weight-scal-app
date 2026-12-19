import React from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from './Text';

interface Props<T extends string> {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
}

export function SegmentedControl<T extends string>({ options, value, onChange, size = 'md' }: Props<T>) {
  const { colors, radius, space } = useTheme();

  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: colors.surfaceAlt,
        borderRadius: radius.pill,
        padding: 3,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      {options.map(opt => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={{
              flex: 1,
              paddingVertical: size === 'sm' ? 6 : 9,
              paddingHorizontal: space.sm,
              borderRadius: radius.pill,
              backgroundColor: active ? colors.accent : 'transparent',
              alignItems: 'center',
            }}
          >
            <Text
              variant="label"
              weight={active ? '700' : '600'}
              style={{ color: active ? colors.onAccent : colors.textMuted }}
              numberOfLines={1}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
