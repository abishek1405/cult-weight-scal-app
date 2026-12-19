import React from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

interface Props {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: { icon: IconName; onPress: () => void; label?: string };
}

/** Compact in-content header used by every pushed screen. */
export const Header: React.FC<Props> = ({ title, subtitle, onBack, right }) => {
  const { colors, radius, space } = useTheme();
  return (
    <View style={{
      flexDirection: 'row', alignItems: 'center', gap: space.md,
      marginBottom: space.lg, marginTop: space.xs,
    }}>
      {onBack && (
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={10}
          style={({ pressed }) => ({
            width: 38, height: 38, borderRadius: radius.md,
            backgroundColor: colors.surfaceAlt,
            borderWidth: 1, borderColor: colors.border,
            alignItems: 'center', justifyContent: 'center',
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Icon name="chevronLeft" size={18} color={colors.text} />
        </Pressable>
      )}
      <View style={{ flex: 1 }}>
        <Text variant="h2" numberOfLines={1}>{title}</Text>
        {subtitle && <Text variant="caption" tone="faint" numberOfLines={1}>{subtitle}</Text>}
      </View>
      {right && (
        <Pressable
          onPress={right.onPress}
          accessibilityRole="button"
          accessibilityLabel={right.label ?? 'Action'}
          hitSlop={10}
          style={({ pressed }) => ({
            width: 38, height: 38, borderRadius: radius.md,
            backgroundColor: colors.surfaceAlt,
            borderWidth: 1, borderColor: colors.border,
            alignItems: 'center', justifyContent: 'center',
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Icon name={right.icon} size={17} color={colors.text} />
        </Pressable>
      )}
    </View>
  );
};
