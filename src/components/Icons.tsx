/**
 * Hand-drawn stroke icons (react-native-svg). All share the same 24x24 viewBox,
 * rounded strokes and a `color`/`size` API, so they inherit whatever tint the
 * caller passes, without an icon-font dependency.
 */
import React from 'react';
import Svg, { Path } from 'react-native-svg';

export interface IconProps {
  color: string;
  size?: number;
  strokeWidth?: number;
  /** Fills the shape, for the solid heart. Outlined by default. */
  fill?: string;
}

export type Icon = (props: IconProps) => React.JSX.Element;

/** A zero-length line draws as a round dot, because the caps are round. */
const dot = (x: number, y: number) => `M${x} ${y}h.01`;

function strokeIcon(...paths: string[]): Icon {
  return function StrokeIcon({ color, size = 22, strokeWidth = 1.8, fill = 'none' }) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill={fill}>
        {paths.map(d => (
          <Path
            key={d}
            d={d}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </Svg>
    );
  };
}

// Tabs
export const HomeIcon = strokeIcon(
  'M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-8.5Z',
  'M9.5 20.5v-6h5v6',
);
export const SlidersIcon = strokeIcon(
  'M4 7h2.9M11.1 7H20',
  'M4 12h8.9M17.1 12H20',
  'M4 17h.9M9.1 17H20',
  'M11.1 7a2.1 2.1 0 1 1-4.2 0 2.1 2.1 0 0 1 4.2 0Z',
  'M17.1 12a2.1 2.1 0 1 1-4.2 0 2.1 2.1 0 0 1 4.2 0Z',
  'M9.1 17a2.1 2.1 0 1 1-4.2 0 2.1 2.1 0 0 1 4.2 0Z',
);
export const InfoIcon = strokeIcon(
  'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0Z',
  'M12 11v5',
  dot(12, 7.8),
);

// Controls
export const PowerIcon = strokeIcon('M7.2 6.4a8 8 0 1 0 9.6 0', 'M12 3v8');
export const BackIcon = strokeIcon('M15 5l-7 7 7 7');
export const ChevronRightIcon = strokeIcon('M9.5 6l6 6-6 6');
export const ChevronDownIcon = strokeIcon('M6 9.5l6 6 6-6');
export const ChevronUpIcon = strokeIcon('M6 14.5l6-6 6 6');
export const ExternalIcon = strokeIcon('M8 16 16.5 7.5', 'M9.5 7h7.5v7.5');
export const CheckIcon = strokeIcon('M5 12.5l4.5 4.5L19 7.5');
export const RefreshIcon = strokeIcon('M19.5 12a7.5 7.5 0 1 1-2.2-5.3L19.5 9', 'M19.5 4.5V9H15');

// Rows
export const BoltIcon = strokeIcon('M13 3 5.5 13.5H12L11 21l7.5-10.5H12L13 3Z');
export const GlobeIcon = strokeIcon(
  'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0Z',
  'M3.5 12h17',
  'M12 3.5c2.4 2.4 3.6 5.2 3.6 8.5s-1.2 6.1-3.6 8.5c-2.4-2.4-3.6-5.2-3.6-8.5s1.2-6.1 3.6-8.5Z',
);
export const SplitIcon = strokeIcon('M12 21v-6.5L5.5 8V4', 'M12 14.5 18.5 8V4', 'M3 6.5 5.5 4 8 6.5', 'M16 6.5 18.5 4 21 6.5');
export const GaugeIcon = strokeIcon('M5.6 18.5a8.5 8.5 0 1 1 12.8 0', 'M12 13.5l3.8-4.3', dot(12, 13.5));
export const HelpIcon = strokeIcon(
  'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0Z',
  'M9.7 9.6a2.4 2.4 0 1 1 3.5 2.1c-.8.4-1.2.9-1.2 1.8',
  dot(12, 16.6),
);
export const ConsoleIcon = strokeIcon('M4 5.5h16v13H4z', 'M7.5 9.5l2.5 2.5-2.5 2.5', 'M12.5 14.5h4');
export const UpdateIcon = strokeIcon('M12 4v11', 'M7.5 10.5 12 15l4.5-4.5', 'M5 19.5h14');
export const HeartIcon = strokeIcon(
  'M12 19.5S4 14.8 4 9.2A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.2c0 5.6-8 10.3-8 10.3Z',
);
export const ShareIcon = strokeIcon(
  'M12 14.5V4',
  'M8 7.5 12 3.5l4 4',
  'M7.5 11H6a1 1 0 0 0-1 1v7.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V12a1 1 0 0 0-1-1h-1.5',
);
export const ShieldIcon = strokeIcon('M12 3.5 5 6v5.5c0 4.3 2.9 7.3 7 9 4.1-1.7 7-4.7 7-9V6l-7-2.5Z');
export const DocumentIcon = strokeIcon('M7 3.5h7l4 4v13H7z', 'M14 3.5v4h4', 'M10 12h5', 'M10 15.5h5');
export const MonitorIcon = strokeIcon('M3.5 5h17v11h-17z', 'M9 20h6', 'M12 16v4');
export const HouseNetworkIcon = strokeIcon(
  'M4 10a11.5 11.5 0 0 1 16 0',
  'M7 13.3a7 7 0 0 1 10 0',
  'M9.9 16.5a3 3 0 0 1 4.2 0',
  dot(12, 19.5),
);
export const AppsIcon = strokeIcon('M4.5 4.5h6v6h-6z', 'M13.5 4.5h6v6h-6z', 'M4.5 13.5h6v6h-6z', 'M13.5 13.5h6v6h-6z');
