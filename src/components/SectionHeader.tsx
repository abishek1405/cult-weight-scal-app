import React from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from './Text';

export const SectionHeader: React.FC<{
  title: string;
  action?: string;
  onAction?: () => void;
  subtitle?: string;
}> = ({ title, action, onAction, subtitle }) => {
  const { space } = useTheme();
  return (
    <View style={{ marginBottom: space.md, marginTop: space.xl }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="h3" weight="700">{title}</Text>
        {action && onAction && (
          <Pressable onPress={onAction} hitSlop={8}>
            <Text variant="label" tone="accent" weight="700">{action}</Text>
          </Pressable>
        )}
      </View>
      {subtitle && <Text variant="caption" tone="faint" style={{ marginTop: 2 }}>{subtitle}</Text>}
    </View>
  );
};
