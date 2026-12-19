import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

interface Props {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  /** Adds the subtle lift wash over the card surface. */
  glass?: boolean;
  tone?: 'default' | 'accent' | 'danger';
}

/**
 * The card surface is painted with plain Views on purpose.
 *
 * An earlier revision washed it with an SVG <LinearGradient> whose stops were
 * rgba() colours. react-native-svg on Android discards the alpha channel of a
 * stop colour, so that wash rendered as solid white and swallowed every card
 * on the dark theme. A flat translucent overlay is visually equivalent at card
 * size, costs no native SVG view, and cannot regress the same way.
 */
export const Card: React.FC<Props> = ({ children, style, padded = true, glass = true, tone = 'default' }) => {
  const theme = useTheme();
  const { colors, radius, space } = theme;

  const borderColor =
    tone === 'accent' ? colors.accentGlow : tone === 'danger' ? 'rgba(255,107,107,0.35)' : colors.border;

  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          borderWidth: StyleSheet.hairlineWidth * 2,
          borderColor,
          overflow: 'hidden',
        },
        theme.shadow.card,
        style,
      ]}
    >
      {glass && (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.cardWash }]} />
      )}
      <View style={padded ? { padding: space.lg } : undefined}>{children}</View>
    </View>
  );
};
