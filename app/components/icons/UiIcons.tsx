import Svg, { Circle, Path } from 'react-native-svg';

type IconProps = { color: string; size?: number };

export const ReviewIcon = ({ color, size = 16 }: IconProps) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
            d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
        />
        <Path d="M12 9v4" stroke={color} strokeWidth={2} strokeLinecap="round" />
        <Circle cx="12" cy="17" r="1" fill={color} />
    </Svg>
);

export const CloseIcon = ({ color, size = 16 }: IconProps) => (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
        <Path d="M5 5l10 10" stroke={color} strokeWidth={2} strokeLinecap="round" />
        <Path d="M15 5 5 15" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
);

export const MoreIcon = ({ color, size = 16 }: IconProps) => (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
        <Circle cx="4.5" cy="10" r="1.5" fill={color} />
        <Circle cx="10" cy="10" r="1.5" fill={color} />
        <Circle cx="15.5" cy="10" r="1.5" fill={color} />
    </Svg>
);

export const ChevronLeftIcon = ({ color, size = 16 }: IconProps) => (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
        <Path
            d="M12.5 4.5 7 10l5.5 5.5"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </Svg>
);

export const ChevronRightIcon = ({ color, size = 16 }: IconProps) => (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
        <Path
            d="M7.5 4.5 13 10l-5.5 5.5"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </Svg>
);

type SortChevronProps = IconProps & { direction: 'asc' | 'desc' };

export const SortChevronIcon = ({ color, size = 12, direction }: SortChevronProps) => (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
        <Path
            d={direction === 'asc' ? 'M4 10l4-4 4 4' : 'M4 6l4 4 4-4'}
            stroke={color}
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </Svg>
);
