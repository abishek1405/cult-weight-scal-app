import React, { useMemo, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, {
  Circle, Defs, G, Line, LinearGradient, Path, Stop, Text as SvgText,
} from 'react-native-svg';
import type { SeriesPoint } from '../services/analytics/trends';
import { useTheme } from '../theme/ThemeProvider';
import { formatShortDate } from '../utils/date';
import { Text } from './Text';

interface Props {
  points: SeriesPoint[];
  height?: number;
  color?: string;
  decimals?: number;
  unit?: string;
  /** Draws a dashed horizontal reference line, e.g. a goal weight. */
  goal?: number | null;
  goalLabel?: string;
  showAxis?: boolean;
}

let seq = 0;

/**
 * Smooth area chart drawn with react-native-svg.
 *
 * Rolled by hand rather than pulled from a chart library so the curve, the
 * gradient and the axis typography match the rest of the app exactly, and so
 * the app carries one less native dependency.
 */
export const LineChart: React.FC<Props> = ({
  points, height = 190, color, decimals = 1, unit = '', goal = null, goalLabel, showAxis = true,
}) => {
  const theme = useTheme();
  const { colors, space } = theme;
  const [width, setWidth] = useState(0);
  const id = useMemo(() => `chart${seq++}`, []);
  const stroke = color ?? colors.accent;

  const padL = showAxis ? 38 : 6;
  const padR = 10;
  const padT = 14;
  const padB = showAxis ? 24 : 8;

  const geometry = useMemo(() => {
    if (width <= 0 || points.length === 0) return null;

    const values = points.map(p => p.v);
    if (goal !== null && Number.isFinite(goal)) values.push(goal);
    let min = Math.min(...values);
    let max = Math.max(...values);
    if (max - min < 1e-6) { min -= 1; max += 1; }
    const pad = (max - min) * 0.18;
    min -= pad;
    max += pad;

    const innerW = Math.max(1, width - padL - padR);
    const innerH = Math.max(1, height - padT - padB);

    const t0 = points[0].t;
    const t1 = points[points.length - 1].t;
    const span = Math.max(1, t1 - t0);

    const x = (t: number) =>
      points.length === 1 ? padL + innerW / 2 : padL + ((t - t0) / span) * innerW;
    const y = (v: number) => padT + innerH - ((v - min) / (max - min)) * innerH;

    const coords = points.map(p => ({ x: x(p.t), y: y(p.v), ...p }));

    // Monotone-ish cubic smoothing: control points at a third of each gap,
    // which keeps the curve from overshooting on spiky weight data.
    let line = '';
    if (coords.length === 1) {
      line = `M ${coords[0].x} ${coords[0].y}`;
    } else {
      line = `M ${coords[0].x} ${coords[0].y}`;
      for (let i = 0; i < coords.length - 1; i++) {
        const p0 = coords[i];
        const p1 = coords[i + 1];
        const dx = (p1.x - p0.x) / 3;
        line += ` C ${p0.x + dx} ${p0.y}, ${p1.x - dx} ${p1.y}, ${p1.x} ${p1.y}`;
      }
    }
    const base = padT + innerH;
    const area = coords.length > 1
      ? `${line} L ${coords[coords.length - 1].x} ${base} L ${coords[0].x} ${base} Z`
      : '';

    return { coords, line, area, min, max, x, y, innerW, innerH, base };
  }, [width, height, points, goal, padL, padR, padT, padB]);

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  if (points.length === 0) {
    return (
      <View style={{ height, alignItems: 'center', justifyContent: 'center' }} onLayout={onLayout}>
        <Text variant="body" tone="faint">Not enough data yet</Text>
      </View>
    );
  }

  return (
    <View onLayout={onLayout} style={{ height }}>
      {geometry && (
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id={`${id}fill`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={stroke} stopOpacity="0.32" />
              <Stop offset="1" stopColor={stroke} stopOpacity="0.02" />
            </LinearGradient>
          </Defs>

          {/* horizontal guides */}
          {showAxis && [0, 0.5, 1].map(f => {
            const yy = padT + geometry.innerH * f;
            const value = geometry.max - (geometry.max - geometry.min) * f;
            return (
              <G key={f}>
                <Line
                  x1={padL} y1={yy} x2={width - padR} y2={yy}
                  stroke={colors.border} strokeWidth={1} strokeDasharray="3 6"
                />
                <SvgText
                  x={padL - 7} y={yy + 3.5} fontSize="9" fill={colors.textFaint} textAnchor="end"
                >
                  {value.toFixed(decimals)}
                </SvgText>
              </G>
            );
          })}

          {goal !== null && Number.isFinite(goal) && (
            <G>
              <Line
                x1={padL} y1={geometry.y(goal)} x2={width - padR} y2={geometry.y(goal)}
                stroke={colors.info} strokeWidth={1.4} strokeDasharray="6 5"
              />
              {goalLabel && (
                <SvgText
                  x={width - padR} y={geometry.y(goal) - 5}
                  fontSize="9" fill={colors.info} textAnchor="end"
                >
                  {goalLabel}
                </SvgText>
              )}
            </G>
          )}

          {geometry.area !== '' && <Path d={geometry.area} fill={`url(#${id}fill)`} />}
          <Path d={geometry.line} stroke={stroke} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />

          {geometry.coords.map((c, i) => {
            const isLast = i === geometry.coords.length - 1;
            if (!isLast && geometry.coords.length > 14) return null;
            return (
              <G key={c.t}>
                {isLast && <Circle cx={c.x} cy={c.y} r={9} fill={stroke} opacity={0.18} />}
                <Circle
                  cx={c.x} cy={c.y} r={isLast ? 4.6 : 2.8}
                  fill={isLast ? stroke : colors.surface}
                  stroke={stroke} strokeWidth={isLast ? 0 : 2}
                />
              </G>
            );
          })}

          {showAxis && geometry.coords.length > 1 && (
            <>
              <SvgText x={padL} y={height - 7} fontSize="9" fill={colors.textFaint} textAnchor="start">
                {formatShortDate(points[0].t)}
              </SvgText>
              <SvgText x={width - padR} y={height - 7} fontSize="9" fill={colors.textFaint} textAnchor="end">
                {formatShortDate(points[points.length - 1].t)}
              </SvgText>
            </>
          )}
        </Svg>
      )}
      {unit !== '' && (
        <Text variant="micro" tone="faint" style={{ position: 'absolute', right: space.xs, top: 0 }}>
          {unit}
        </Text>
      )}
    </View>
  );
};
