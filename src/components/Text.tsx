import React from 'react';
import { StyleSheet, Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

export type TextVariant =
  | 'display' | 'h1' | 'h2' | 'h3' | 'body' | 'label' | 'caption' | 'micro' | 'mono';

export type TextTone = 'default' | 'muted' | 'faint' | 'accent' | 'danger' | 'warn' | 'onAccent';

interface Props extends TextProps {
  variant?: TextVariant;
  tone?: TextTone;
  weight?: TextStyle['fontWeight'];
  align?: TextStyle['textAlign'];
  /** Tightens letter spacing for large numerals. */
  numeric?: boolean;
}

export const Text: React.FC<Props> = ({
  variant = 'body',
  tone = 'default',
  weight,
  align,
  numeric,
  style,
  ...rest
}) => {
  const theme = useTheme();
  const { font, colors } = theme;

  const sizes: Record<TextVariant, TextStyle> = {
    display: { fontSize: font.display, fontWeight: '800', letterSpacing: -2.2, lineHeight: font.display * 1.02 },
    h1: { fontSize: font.h1, fontWeight: '700', letterSpacing: -0.8 },
    h2: { fontSize: font.h2, fontWeight: '700', letterSpacing: -0.4 },
    h3: { fontSize: font.h3, fontWeight: '600', letterSpacing: -0.2 },
    body: { fontSize: font.body, fontWeight: '400', lineHeight: font.body * 1.45 },
    label: { fontSize: font.label, fontWeight: '600', letterSpacing: 0.1 },
    caption: { fontSize: font.caption, fontWeight: '500', letterSpacing: 0.4 },
    micro: { fontSize: font.micro, fontWeight: '600', letterSpacing: 0.8 },
    mono: { fontSize: 12, fontFamily: 'monospace', letterSpacing: 0.2 },
  };

  const tones: Record<TextTone, string> = {
    default: colors.text,
    muted: colors.textMuted,
    faint: colors.textFaint,
    accent: colors.accent,
    danger: colors.danger,
    warn: colors.warn,
    onAccent: colors.onAccent,
  };

  return (
    <RNText
      {...rest}
      style={StyleSheet.flatten([
        sizes[variant],
        { color: tones[tone] },
        numeric && { fontVariant: ['tabular-nums'] as TextStyle['fontVariant'] },
        weight ? { fontWeight: weight } : null,
        align ? { textAlign: align } : null,
        style,
      ])}
    />
  );
};
