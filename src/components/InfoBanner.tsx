import React from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

interface Props {
  tone?: 'info' | 'warn' | 'danger' | 'accent';
  icon?: IconName;
  title?: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
}

export const InfoBanner: React.FC<Props> = ({
  tone = 'info', icon, title, message, actionLabel, onAction, onDismiss,
}) => {
  const { colors, radius, space } = useTheme();
  const color =
    tone === 'warn' ? colors.warn
    : tone === 'danger' ? colors.danger
    : tone === 'accent' ? colors.accent
    : colors.info;

  return (
    <View
      style={{
        flexDirection: 'row', gap: space.md,
        backgroundColor: `${color}14`,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: `${color}33`,
        padding: space.md,
        alignItems: 'flex-start',
      }}
    >
      <Icon name={icon ?? (tone === 'info' ? 'info' : 'alert')} size={17} color={color} />
      <View style={{ flex: 1, gap: 3 }}>
        {title && <Text variant="label" style={{ color }} weight="700">{title}</Text>}
        <Text variant="caption" tone="muted" style={{ lineHeight: 16 }}>{message}</Text>
        {actionLabel && onAction && (
          <Pressable onPress={onAction} style={{ marginTop: 4 }}>
            <Text variant="caption" style={{ color }} weight="700">{actionLabel}</Text>
          </Pressable>
        )}
      </View>
      {onDismiss && (
        <Pressable onPress={onDismiss} hitSlop={8}>
          <Icon name="close" size={15} color={colors.textFaint} />
        </Pressable>
      )}
    </View>
  );
};
