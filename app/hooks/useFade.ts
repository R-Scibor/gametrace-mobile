import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated } from 'react-native';
import { motion } from '../theme/motion';

type ReduceMotionListener = (enabled: boolean) => void;

let cachedReduceMotion = false;
let reduceMotionInitialized = false;
let reduceMotionPromise: Promise<boolean> | null = null;
let nativeSubscription: { remove?: () => void } | null = null;
const listeners = new Set<ReduceMotionListener>();

function ensureReduceMotionSingleton(): Promise<boolean> {
    if (!reduceMotionPromise) {
        nativeSubscription = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v) => {
            cachedReduceMotion = Boolean(v);
            reduceMotionInitialized = true;
            listeners.forEach((fn) => fn(cachedReduceMotion));
        }) ?? null;

        const query = AccessibilityInfo.isReduceMotionEnabled?.();
        reduceMotionPromise = (query ? Promise.resolve(query) : Promise.resolve(false))
            .then((v) => {
                cachedReduceMotion = Boolean(v);
                reduceMotionInitialized = true;
                listeners.forEach((fn) => fn(cachedReduceMotion));
                return cachedReduceMotion;
            })
            .catch(() => {
                reduceMotionInitialized = true;
                return cachedReduceMotion;
            });
    }
    return reduceMotionPromise;
}

/**
 * Reference-counted singleton subscription to OS reduce-motion state.
 * Registers at most one native listener for the app and cleans it up when
 * the last subscriber unmounts.
 */
export function subscribeReduceMotionChanges(onChange: ReduceMotionListener): {
    current: boolean;
    initialized: boolean;
    ready: Promise<boolean>;
    unsubscribe: () => void;
} {
    listeners.add(onChange);
    const ready = ensureReduceMotionSingleton();
    return {
        current: cachedReduceMotion,
        initialized: reduceMotionInitialized,
        ready,
        unsubscribe: () => {
            listeners.delete(onChange);
            if (listeners.size === 0) {
                nativeSubscription?.remove?.();
                nativeSubscription = null;
                reduceMotionPromise = null;
                reduceMotionInitialized = false;
                cachedReduceMotion = false;
            }
        },
    };
}

export function isReduceMotionInitialized(): boolean {
    return reduceMotionInitialized;
}

/** Tracks the OS reduce-motion setting without re-rendering. */
export function useReduceMotionRef() {
    const ref = useRef(cachedReduceMotion);
    useEffect(() => {
        const sub = subscribeReduceMotionChanges((v) => {
            ref.current = v;
        });
        ref.current = sub.current;
        return sub.unsubscribe;
    }, []);
    return ref;
}

/**
 * 0 to 1 progress that follows `active`. Drive opacity layers with it (native driver)
 * to crossfade a color change, like the tab bar does.
 */
export function useFade(active: boolean): Animated.Value {
    const value = useRef(new Animated.Value(active ? 1 : 0)).current;
    const prevActiveRef = useRef(active);
    const reduceMotion = useReduceMotionRef();

    useEffect(() => {
        if (prevActiveRef.current === active) {
            return;
        }
        prevActiveRef.current = active;
        const toValue = active ? 1 : 0;
        if (reduceMotion.current) {
            value.setValue(toValue);
            return;
        }
        const anim = Animated.timing(value, {
            toValue,
            duration: motion.fade,
            easing: motion.easing,
            useNativeDriver: true,
        });
        anim.start();
        return () => anim.stop();
    }, [active, value, reduceMotion]);

    return value;
}
