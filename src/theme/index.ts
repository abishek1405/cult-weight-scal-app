/**
 * SmartScale design tokens.
 *
 * Direction: "instrument panel at night". Deep desaturated charcoal-green
 * grounds, a single mint accent reserved for live/positive signal, and
 * generous negative space so the weight number can carry the screen.
 */

export interface ThemePalette {
  bg: string;
  bgSunken: string;
  surface: string;
  surfaceAlt: string;
  surfaceGlass: string;
  border: string;
  borderStrong: string;

  text: string;
  textMuted: string;
  textFaint: string;
  onAccent: string;

  accent: string;
  accentDeep: string;
  accentSoft: string;
  accentGlow: string;

  low: string;
  optimal: string;
  high: string;
  danger: string;
  warn: string;
  info: string;
  neutral: string;

  /**
   * Two-stop gradients, consumed by SVG <LinearGradient>.
   *
   * Stop colours MUST be opaque (hex or rgb). react-native-svg on Android
   * drops the alpha channel of an rgba() stop colour, which renders the
   * gradient fully opaque -- an rgba(255,255,255,0.05) wash becomes solid
   * white. Where a translucent gradient is wanted, use the stopOpacity
   * attribute instead (see LineChart/Sparkline), or a plain View overlay
   * (see Card).
   */
  gradAccent: [string, string];
  gradScreen: [string, string];
  /** Flat translucent lift painted over a card surface, as a plain View. */
  cardWash: string;
  skeleton: string;
}

export interface Theme {
  name: 'dark' | 'light';
  isDark: boolean;
  colors: ThemePalette;
  space: typeof space;
  radius: typeof radius;
  font: typeof font;
  shadow: {
    card: object;
    float: object;
  };
}

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  xxxl: 40,
} as const;

export const radius = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 30,
  pill: 999,
} as const;

export const font = {
  /** Platform default is used deliberately: Roboto reads cleanly at display sizes. */
  display: 56,
  h1: 30,
  h2: 22,
  h3: 18,
  body: 15,
  label: 13,
  caption: 11,
  micro: 10,
  weightBlack: '800' as const,
  weightBold: '700' as const,
  weightMed: '600' as const,
  weightReg: '400' as const,
};

const darkColors: ThemePalette = {
  bg: '#070B0A',
  bgSunken: '#040706',
  surface: '#111A17',
  surfaceAlt: '#18231F',
  surfaceGlass: 'rgba(255,255,255,0.04)',
  border: 'rgba(255,255,255,0.07)',
  borderStrong: 'rgba(255,255,255,0.14)',

  text: '#F1F6F3',
  textMuted: '#8EA09A',
  textFaint: '#5A6B65',
  onAccent: '#04130D',

  accent: '#3DDC97',
  accentDeep: '#14B278',
  accentSoft: 'rgba(61,220,151,0.13)',
  accentGlow: 'rgba(61,220,151,0.30)',

  low: '#5AA9FF',
  optimal: '#3DDC97',
  high: '#FFB64D',
  danger: '#FF6B6B',
  warn: '#FFB64D',
  info: '#5AA9FF',
  neutral: '#8EA09A',

  gradAccent: ['#3DDC97', '#17A0B5'],
  gradScreen: ['#0B1512', '#070B0A'],
  cardWash: 'rgba(255,255,255,0.035)',
  skeleton: 'rgba(255,255,255,0.06)',
};

const lightColors: ThemePalette = {
  bg: '#F3F6F4',
  bgSunken: '#E8EDEA',
  surface: '#FFFFFF',
  surfaceAlt: '#F7FAF8',
  surfaceGlass: 'rgba(12,24,20,0.03)',
  border: 'rgba(12,24,20,0.09)',
  borderStrong: 'rgba(12,24,20,0.16)',

  text: '#0C1614',
  textMuted: '#55655F',
  textFaint: '#869690',
  onAccent: '#FFFFFF',

  accent: '#0E9F6E',
  accentDeep: '#0A7E57',
  accentSoft: 'rgba(14,159,110,0.11)',
  accentGlow: 'rgba(14,159,110,0.22)',

  low: '#2F7FE0',
  optimal: '#0E9F6E',
  high: '#C97A10',
  danger: '#D64545',
  warn: '#C97A10',
  info: '#2F7FE0',
  neutral: '#55655F',

  gradAccent: ['#0E9F6E', '#0E8FA0'],
  gradScreen: ['#FFFFFF', '#F3F6F4'],
  cardWash: 'rgba(12,24,20,0.022)',
  skeleton: 'rgba(12,24,20,0.06)',
};

export const darkTheme: Theme = {
  name: 'dark',
  isDark: true,
  colors: darkColors,
  space,
  radius,
  font,
  shadow: {
    card: {
      shadowColor: '#000',
      shadowOpacity: 0.5,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 8 },
      elevation: 6,
    },
    float: {
      shadowColor: '#000',
      shadowOpacity: 0.6,
      shadowRadius: 26,
      shadowOffset: { width: 0, height: 14 },
      elevation: 14,
    },
  },
};

export const lightTheme: Theme = {
  ...darkTheme,
  name: 'light',
  isDark: false,
  colors: lightColors,
  shadow: {
    card: {
      shadowColor: '#0C1614',
      shadowOpacity: 0.07,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 6 },
      elevation: 3,
    },
    float: {
      shadowColor: '#0C1614',
      shadowOpacity: 0.12,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 12 },
      elevation: 10,
    },
  },
};

export const toneColor = (t: Theme, tone: 'low' | 'optimal' | 'high' | 'neutral') =>
  tone === 'low'
    ? t.colors.low
    : tone === 'high'
    ? t.colors.high
    : tone === 'optimal'
    ? t.colors.optimal
    : t.colors.neutral;
