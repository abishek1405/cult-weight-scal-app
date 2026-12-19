import React from 'react';
import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';

export type IconName =
  | 'home' | 'chart' | 'history' | 'settings' | 'bluetooth' | 'bell' | 'user'
  | 'scale' | 'plus' | 'chevronRight' | 'chevronLeft' | 'chevronDown' | 'close'
  | 'check' | 'trash' | 'search' | 'download' | 'refresh' | 'heart' | 'droplet'
  | 'flame' | 'activity' | 'bone' | 'info' | 'alert' | 'moon' | 'sun' | 'camera'
  | 'share' | 'zap' | 'target' | 'calendar' | 'terminal' | 'shield' | 'ruler'
  | 'trendUp' | 'trendDown' | 'minus' | 'compare' | 'filter' | 'lock';

interface Props {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export const Icon: React.FC<Props> = ({ name, size = 22, color, strokeWidth = 1.8 }) => {
  const theme = useTheme();
  const c = color ?? theme.colors.text;
  const p = { stroke: c, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {render(name, p, c)}
    </Svg>
  );
};

function render(name: IconName, p: object, c: string) {
  switch (name) {
    case 'home':
      return <>
        <Path d="M3 10.5 12 3l9 7.5" {...p} />
        <Path d="M5.5 9.5V20h13V9.5" {...p} />
        <Path d="M9.5 20v-6h5v6" {...p} />
      </>;
    case 'chart':
      return <>
        <Polyline points="3,16 9,10 13,14 21,5" {...p} />
        <Line x1="3" y1="20.5" x2="21" y2="20.5" {...p} />
      </>;
    case 'history':
      return <>
        <Circle cx="12" cy="12" r="8.5" {...p} />
        <Polyline points="12,7 12,12 15.5,14" {...p} />
      </>;
    case 'settings':
      return <>
        <Circle cx="12" cy="12" r="3" {...p} />
        <Path d="M12 2.5v2.2M12 19.3v2.2M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6" {...p} />
      </>;
    case 'bluetooth':
      return <Path d="M7 7.5 17 16.5 12 21V3l5 4.5L7 16.5" {...p} />;
    case 'bell':
      return <>
        <Path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 13 6 9Z" {...p} />
        <Path d="M10 18.5a2 2 0 0 0 4 0" {...p} />
      </>;
    case 'user':
      return <>
        <Circle cx="12" cy="8" r="3.8" {...p} />
        <Path d="M4.5 20.5c0-3.9 3.4-6.5 7.5-6.5s7.5 2.6 7.5 6.5" {...p} />
      </>;
    case 'scale':
      return <>
        <Rect x="3.5" y="3.5" width="17" height="17" rx="4" {...p} />
        <Path d="M8 10.5a4 4 0 0 1 8 0" {...p} />
        <Line x1="12" y1="10.5" x2="14" y2="8.2" {...p} />
      </>;
    case 'plus':
      return <Path d="M12 5v14M5 12h14" {...p} />;
    case 'minus':
      return <Path d="M5 12h14" {...p} />;
    case 'chevronRight':
      return <Polyline points="9,4.5 16.5,12 9,19.5" {...p} />;
    case 'chevronLeft':
      return <Polyline points="15,4.5 7.5,12 15,19.5" {...p} />;
    case 'chevronDown':
      return <Polyline points="4.5,9 12,16.5 19.5,9" {...p} />;
    case 'close':
      return <Path d="M6 6l12 12M18 6 6 18" {...p} />;
    case 'check':
      return <Polyline points="4.5,12.5 9.5,17.5 19.5,6.5" {...p} />;
    case 'trash':
      return <>
        <Path d="M4 6.5h16" {...p} />
        <Path d="M9 6.5V4.5h6v2" {...p} />
        <Path d="M6.5 6.5 7.5 20h9l1-13.5" {...p} />
        <Path d="M10.5 10v6M13.5 10v6" {...p} />
      </>;
    case 'search':
      return <>
        <Circle cx="11" cy="11" r="6.5" {...p} />
        <Line x1="16" y1="16" x2="20.5" y2="20.5" {...p} />
      </>;
    case 'download':
      return <>
        <Path d="M12 3.5v11" {...p} />
        <Polyline points="7.5,10.5 12,15 16.5,10.5" {...p} />
        <Path d="M4.5 17.5v3h15v-3" {...p} />
      </>;
    case 'refresh':
      return <>
        <Path d="M20 12a8 8 0 1 1-2.6-5.9" {...p} />
        <Polyline points="20.5,3.5 20.5,8 16,8" {...p} />
      </>;
    case 'heart':
      return <Path d="M12 20.5s-7.5-4.6-7.5-9.8a4.3 4.3 0 0 1 7.5-2.8 4.3 4.3 0 0 1 7.5 2.8c0 5.2-7.5 9.8-7.5 9.8Z" {...p} />;
    case 'droplet':
      return <Path d="M12 3.5s5.5 6 5.5 9.8a5.5 5.5 0 0 1-11 0C6.5 9.5 12 3.5 12 3.5Z" {...p} />;
    case 'flame':
      return <Path d="M12 21c3.3 0 5.5-2.2 5.5-5.2 0-3.9-4-5.5-3-9.8-2.6 1-4.6 3.6-4.6 6 0 1.2-.8 1.7-1.4 1-.6-.7-.5-1.9-.5-1.9S6.5 12.6 6.5 15.8C6.5 18.8 8.7 21 12 21Z" {...p} />;
    case 'activity':
      return <Polyline points="2.5,12 7,12 10,4.5 14,19.5 17,12 21.5,12" {...p} />;
    case 'bone':
      return <Path d="M7.5 16.5 16.5 7.5M6.6 13.4a2.4 2.4 0 1 0-2.1 3.6 2.4 2.4 0 1 0 3.6 2.1M17.4 10.6a2.4 2.4 0 1 0 2.1-3.6 2.4 2.4 0 1 0-3.6-2.1" {...p} />;
    case 'info':
      return <>
        <Circle cx="12" cy="12" r="8.5" {...p} />
        <Path d="M12 11v5.5" {...p} />
        <Circle cx="12" cy="8" r="0.9" fill={c} stroke="none" />
      </>;
    case 'alert':
      return <>
        <Path d="M12 3.8 21 19.5H3L12 3.8Z" {...p} />
        <Path d="M12 9.5v4.5" {...p} />
        <Circle cx="12" cy="16.8" r="0.9" fill={c} stroke="none" />
      </>;
    case 'moon':
      return <Path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" {...p} />;
    case 'sun':
      return <>
        <Circle cx="12" cy="12" r="4" {...p} />
        <Path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5" {...p} />
      </>;
    case 'camera':
      return <>
        <Path d="M3.5 8.5h3.2l1.5-2.5h7.6l1.5 2.5h3.2v11h-17v-11Z" {...p} />
        <Circle cx="12" cy="13.5" r="3.6" {...p} />
      </>;
    case 'share':
      return <>
        <Path d="M12 15.5V4M8.5 7.5 12 4l3.5 3.5" {...p} />
        <Path d="M5 13v7h14v-7" {...p} />
      </>;
    case 'zap':
      return <Path d="M13.5 2.5 5 13.5h6L10.5 21.5 19 10.5h-6l.5-8Z" {...p} />;
    case 'target':
      return <>
        <Circle cx="12" cy="12" r="8.5" {...p} />
        <Circle cx="12" cy="12" r="4.5" {...p} />
        <Circle cx="12" cy="12" r="1" fill={c} stroke="none" />
      </>;
    case 'calendar':
      return <>
        <Rect x="3.5" y="5" width="17" height="15.5" rx="3" {...p} />
        <Path d="M3.5 10h17M8 3v4M16 3v4" {...p} />
      </>;
    case 'terminal':
      return <>
        <Rect x="3" y="4.5" width="18" height="15" rx="3" {...p} />
        <Polyline points="7.5,10 10.5,12.5 7.5,15" {...p} />
        <Line x1="12.5" y1="15.5" x2="17" y2="15.5" {...p} />
      </>;
    case 'shield':
      return <Path d="M12 3 20 6v6c0 4.5-3.4 8-8 9.5C7.4 20 4 16.5 4 12V6l8-3Z" {...p} />;
    case 'ruler':
      return <>
        <Rect x="2.5" y="8" width="19" height="8" rx="2" {...p} />
        <Path d="M7 8v3M11 8v4.5M15 8v3M19 8v4.5" {...p} />
      </>;
    case 'trendUp':
      return <>
        <Polyline points="3,17 9.5,10.5 13.5,14.5 21,7" {...p} />
        <Polyline points="15.5,7 21,7 21,12.5" {...p} />
      </>;
    case 'trendDown':
      return <>
        <Polyline points="3,7 9.5,13.5 13.5,9.5 21,17" {...p} />
        <Polyline points="15.5,17 21,17 21,11.5" {...p} />
      </>;
    case 'compare':
      return <>
        <Path d="M6 4.5v15M18 4.5v15" {...p} />
        <Path d="M6 9h12M6 15h12" {...p} />
      </>;
    case 'filter':
      return <Path d="M3.5 5.5h17l-6.5 7.5v6l-4 2v-8L3.5 5.5Z" {...p} />;
    case 'lock':
      return <>
        <Rect x="4.5" y="10.5" width="15" height="10" rx="3" {...p} />
        <Path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" {...p} />
      </>;
    default:
      return <Circle cx="12" cy="12" r="8" {...p} />;
  }
}
