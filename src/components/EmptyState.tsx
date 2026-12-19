import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

interface Props {
  icon?: IconName;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<Props> = ({ icon = 'scale', title, message, actionLabel, onAction }) => {
  const { colors, space, radius } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: space.xxxl, gap: space.md }}>
      <View
        style={{
          width: 72, height: 72, borderRadius: radius.xl,
          backgroundColor: colors.accentSoft,
          alignItems: 'center', justifyContent: 'center',
        }}
      >
        <Icon name={icon} size={30} color={colors.accent} />
      </View>
      <Text variant="h2" align="center">{title}</Text>
      <Text variant="body" tone="muted" align="center" style={{ maxWidth: 300 }}>{message}</Text>
      {actionLabel && onAction && (
        <Button label={actionLabel} onPress={onAction} style={{ marginTop: space.sm }} />
      )}
    </View>
  );
};
