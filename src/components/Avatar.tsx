import React from 'react';
import { Image, Pressable, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from './Text';

interface Props {
  name: string;
  uri?: string | null;
  size?: number;
  onPress?: () => void;
  ring?: boolean;
}

export const Avatar: React.FC<Props> = ({ name, uri, size = 44, onPress, ring }) => {
  const { colors } = useTheme();
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() ?? '')
    .join('') || '?';

  const inner = (
    <View
      style={{
        width: size, height: size, borderRadius: size / 2,
        backgroundColor: colors.accentSoft,
        alignItems: 'center', justifyContent: 'center',
        borderWidth: ring ? 2 : 1,
        borderColor: ring ? colors.accent : colors.border,
        overflow: 'hidden',
      }}
    >
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size }} resizeMode="cover" />
      ) : (
        <Text style={{ fontSize: size * 0.36, color: colors.accent }} weight="700">
          {initials}
        </Text>
      )}
    </View>
  );

  if (!onPress) return inner;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
      {inner}
    </Pressable>
  );
};
