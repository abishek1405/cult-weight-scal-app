import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';

let seq = 0;

interface Props {
  /** 0..1 */
  progress: number;
  size?: number;
  thickness?: number;
  color?: string;
  trackColor?: string;
  children?: React.ReactNode;
}

export const RingProgress: React.FC<Props> = ({
  progress, size = 120, thickness = 10, color, trackColor, children,
}) => {
  const { colors } = useTheme();
  const id = React.useMemo(() => `ring${seq++}`, []);
  const c = color ?? colors.accent;
  const r = (size - thickness) / 2;
  const circumference = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={c} />
            <Stop offset="1" stopColor={colors.gradAccent[1]} />
          </LinearGradient>
        </Defs>
        <Circle
          cx={size / 2} cy={size / 2} r={r}
          stroke={trackColor ?? colors.surfaceAlt} strokeWidth={thickness} fill="none"
        />
        <Circle
          cx={size / 2} cy={size / 2} r={r}
          stroke={`url(#${id})`} strokeWidth={thickness} fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - clamped)}
        />
      </Svg>
      {children}
    </View>
  );
};
