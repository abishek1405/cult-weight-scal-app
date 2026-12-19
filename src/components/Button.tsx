import React from 'react';
import { ActivityIndicator, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface Props {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  icon?: IconName;
  iconRight?: IconName;
  disabled?: boolean;
  loading?: boolean;
  full?: boolean;
  style?: StyleProp<ViewStyle>;
}

let seq = 0;

export const Button: React.FC<Props> = ({
  label, onPress, variant = 'primary', size = 'md',
  icon, iconRight, disabled, loading, full, style,
}) => {
  const theme = useTheme();
  const { colors, radius, space } = theme;
  const gid = React.useMemo(() => `btn${seq++}`, []);

  const heights: Record<Size, number> = { sm: 38, md: 48, lg: 56 };
  const isPrimary = variant === 'primary';
  const inactive = disabled || loading;

  const fg =
    variant === 'primary' ? colors.onAccent
    : variant === 'danger' ? colors.danger
    : variant === 'ghost' ? colors.textMuted
    : colors.text;

  const bg =
    variant === 'secondary' ? colors.surfaceAlt
    : variant === 'danger' ? 'transparent'
    : 'transparent';

  const border =
    variant === 'secondary' ? colors.border
    : variant === 'danger' ? 'rgba(255,107,107,0.4)'
    : 'transparent';

  return (
    <Pressable
      onPress={inactive ? undefined : onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive }}
      style={({ pressed }) => [
        {
          height: heights[size],
          borderRadius: radius.pill,
          borderWidth: border === 'transparent' ? 0 : 1,
          borderColor: border,
          backgroundColor: bg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: size === 'sm' ? space.lg : space.xxl,
          opacity: inactive ? 0.45 : pressed ? 0.85 : 1,
          transform: [{ scale: pressed && !inactive ? 0.985 : 1 }],
          overflow: 'hidden',
          alignSelf: full ? 'stretch' : 'flex-start',
        },
        isPrimary && theme.shadow.card,
        style,
      ]}
    >
      {isPrimary && (
        <Svg style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} pointerEvents="none">
          <Defs>
            <LinearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={colors.gradAccent[0]} />
              <Stop offset="1" stopColor={colors.gradAccent[1]} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gid})`} />
        </Svg>
      )}

      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          {icon && <Icon name={icon} size={size === 'sm' ? 16 : 18} color={fg} />}
          <Text variant={size === 'sm' ? 'label' : 'h3'} style={{ color: fg }} weight="700">
            {label}
          </Text>
          {iconRight && <Icon name={iconRight} size={size === 'sm' ? 16 : 18} color={fg} />}
        </View>
      )}
    </Pressable>
  );
};
