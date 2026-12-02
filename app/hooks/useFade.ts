import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated } from 'react-native';
import { motion } from '../theme/motion';

/** Tracks the OS reduce-motion setting without re-rendering. */
export function useReduceMotionRef() {
    const ref = useRef(false);
    useEffect(() => {
        let alive = true;
        AccessibilityInfo.isReduceMotionEnabled?.()
            .then((v) => { if (alive) ref.current = !!v; })
            .catch(() => undefined);
        const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v) => { ref.current = !!v; });
        return () => { alive = false; sub?.remove?.(); };
    }, []);
    return ref;
}

/**
 * 0 to 1 progress that follows `active`. Drive opacity layers with it (native driver)
 * to crossfade a color change, like the tab bar does.
 */
export function useFade(active: boolean): Animated.Value {
    const value = useRef(new Animated.Value(active ? 1 : 0)).current;
    const first = useRef(true);
    const reduceMotion = useReduceMotionRef();

    useEffect(() => {
        if (first.current) {
            first.current = false;
            return;
        }
        const toValue = active ? 1 : 0;
        if (reduceMotion.current) {
            value.setValue(toValue);
            return;
        }
        Animated.timing(value, {
            toValue,
            duration: motion.fade,
            easing: motion.easing,
            useNativeDriver: true,
        }).start();
    }, [active, value, reduceMotion]);

    return value;
}
