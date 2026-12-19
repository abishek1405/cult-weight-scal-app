import React, { useMemo, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import type { SeriesPoint } from '../services/analytics/trends';
import { useTheme } from '../theme/ThemeProvider';

let seq = 0;

export const Sparkline: React.FC<{
  points: SeriesPoint[];
  height?: number;
  color?: string;
}> = ({ points, height = 34, color }) => {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const id = useMemo(() => `spark${seq++}`, []);
  const stroke = color ?? colors.accent;

  const paths = useMemo(() => {
    if (width <= 0 || points.length < 2) return null;
    const vals = points.map(p => p.v);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const range = max - min || 1;
    const step = width / (points.length - 1);
    const y = (v: number) => height - 3 - ((v - min) / range) * (height - 6);

    let d = `M 0 ${y(points[0].v)}`;
    for (let i = 1; i < points.length; i++) {
      const x0 = (i - 1) * step;
      const x1 = i * step;
      const dx = (x1 - x0) / 3;
      d += ` C ${x0 + dx} ${y(points[i - 1].v)}, ${x1 - dx} ${y(points[i].v)}, ${x1} ${y(points[i].v)}`;
    }
    return { line: d, area: `${d} L ${width} ${height} L 0 ${height} Z` };
  }, [width, height, points]);

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  return (
    <View onLayout={onLayout} style={{ height }}>
      {paths && (
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={stroke} stopOpacity="0.28" />
              <Stop offset="1" stopColor={stroke} stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Path d={paths.area} fill={`url(#${id})`} />
          <Path d={paths.line} stroke={stroke} strokeWidth={2} fill="none" strokeLinecap="round" />
        </Svg>
      )}
    </View>
  );
};
