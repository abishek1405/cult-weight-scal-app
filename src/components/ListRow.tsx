import React from 'react';
import { Pressable, Switch, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

interface Props {
  icon?: IconName;
  label: string;
  value?: string;
  description?: string;
  onPress?: () => void;
  danger?: boolean;
  right?: React.ReactNode;
  toggle?: { value: boolean; onChange: (v: boolean) => void };
  last?: boolean;
}

export const ListRow: React.FC<Props> = ({
  icon, label, value, description, onPress, danger, right, toggle, last,
}) => {
  const { colors, space } = useTheme();
  const color = danger ? colors.danger : colors.text;

  const content = (
    <View
      style={{
        flexDirection: 'row', alignItems: 'center', gap: space.md,
        paddingVertical: space.md,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: colors.border,
      }}
    >
      {icon && (
        <View
          style={{
            width: 34, height: 34, borderRadius: 11,
            backgroundColor: danger ? 'rgba(255,107,107,0.12)' : colors.surfaceAlt,
            alignItems: 'center', justifyContent: 'center',
          }}
        >
          <Icon name={icon} size={16} color={danger ? colors.danger : colors.textMuted} />
        </View>
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body" weight="600" style={{ color }}>{label}</Text>
        {description && <Text variant="caption" tone="faint">{description}</Text>}
      </View>
      {value && <Text variant="label" tone="muted">{value}</Text>}
      {toggle && (
        <Switch
          value={toggle.value}
          onValueChange={toggle.onChange}
          trackColor={{ false: colors.surfaceAlt, true: colors.accentDeep }}
          thumbColor={toggle.value ? colors.accent : colors.textFaint}
        />
      )}
      {right}
      {onPress && !toggle && !right && (
        <Icon name="chevronRight" size={16} color={colors.textFaint} />
      )}
    </View>
  );

  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      {content}
    </Pressable>
  );
};
