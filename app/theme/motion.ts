import { Easing } from 'react-native';

/** Shared motion tokens. Everything animates with the native driver (opacity and transform only). */
export const motion = {
    /** Press feedback going in and out. */
    pressIn: 80,
    pressOut: 140,
    /** Color crossfade for chips, tabs and toggles. */
    fade: 180,
    easing: Easing.out(Easing.cubic),
    /** Spring used by the tab bar icon, kept subtle with no bounce. */
    spring: { stiffness: 320, damping: 28, mass: 1, useNativeDriver: true },
    /** First load placeholders: a gentle opacity pulse between these values. */
    skeleton: { duration: 900, low: 0.35, high: 0.75 },
    /** Pressed state for rows and covers. */
    pressScale: 0.985,
    pressOpacity: 0.85,
} as const;
