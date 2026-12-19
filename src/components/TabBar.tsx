import React from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface TabItem {
  key: string;
  label: string;
  icon: IconName;
}

interface Props {
  items: TabItem[];
  active: string;
  onChange: (key: string) => void;
  /** Centre action button, e.g. "Measure". */
  centre?: { icon: IconName; onPress: () => void; label: string };
}

export const TabBar: React.FC<Props> = ({ items, active, onChange, centre }) => {
  const theme = useTheme();
  const { colors, radius, space } = theme;
  const insets = useSafeAreaInsets();

  const left = items.slice(0, Math.ceil(items.length / 2));
  const right = items.slice(Math.ceil(items.length / 2));

  const renderTab = (item: TabItem) => {
    const isActive = item.key === active;
    return (
      <Pressable
        key={item.key}
        onPress={() => onChange(item.key)}
        accessibilityRole="tab"
        accessibilityState={{ selected: isActive }}
        style={{ flex: 1, alignItems: 'center', gap: 3, paddingVertical: 6 }}
      >
        <Icon name={item.icon} size={21} color={isActive ? colors.accent : colors.textFaint} />
        <Text
          variant="micro"
          style={{ color: isActive ? colors.accent : colors.textFaint }}
          weight={isActive ? '700' : '600'}
        >
          {item.label.toUpperCase()}
        </Text>
      </Pressable>
    );
  };

  return (
    <View
      style={{
        position: 'absolute', left: space.lg, right: space.lg,
        bottom: insets.bottom + space.sm,
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: theme.isDark ? 'rgba(17,26,23,0.96)' : 'rgba(255,255,255,0.97)',
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: colors.border,
        paddingHorizontal: space.sm,
        paddingVertical: space.xs,
        ...theme.shadow.float,
      }}
    >
      {left.map(renderTab)}

      {centre && (
        <Pressable
          onPress={centre.onPress}
          accessibilityRole="button"
          accessibilityLabel={centre.label}
          style={({ pressed }) => ({
            width: 54, height: 54, borderRadius: 27,
            backgroundColor: colors.accent,
            alignItems: 'center', justifyContent: 'center',
            marginHorizontal: space.xs,
            marginTop: -22,
            transform: [{ scale: pressed ? 0.94 : 1 }],
            ...theme.shadow.float,
          })}
        >
          <Icon name={centre.icon} size={24} color={colors.onAccent} strokeWidth={2.2} />
        </Pressable>
      )}

      {right.map(renderTab)}
    </View>
  );
};
