import { ReactNode, useEffect, useRef } from 'react';
import { Animated, StyleProp, View, ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors } from '../theme/colors';
import { motion } from '../theme/motion';
import { radius, space } from '../theme/typography';
import { isReduceMotionInitialized, subscribeReduceMotionChanges } from '../hooks/useFade';

/**
 * Wraps first-load placeholders in one shared, gentle opacity pulse (native driver).
 * Reduce motion keeps the placeholders static and stops active loops on runtime toggle.
 */
export function SkeletonPulse({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
    const { t } = useTranslation('common');
    const opacity = useRef(new Animated.Value(motion.skeleton.high)).current;

    useEffect(() => {
        let cancelled = false;
        let loop: Animated.CompositeAnimation | null = null;

        const startLoop = () => {
            if (cancelled || loop) return;
            loop = Animated.loop(
                Animated.sequence([
                    Animated.timing(opacity, { toValue: motion.skeleton.low, duration: motion.skeleton.duration, easing: motion.easing, useNativeDriver: true }),
                    Animated.timing(opacity, { toValue: motion.skeleton.high, duration: motion.skeleton.duration, easing: motion.easing, useNativeDriver: true }),
                ]),
            );
            loop.start();
        };

        const stopLoop = () => {
            loop?.stop();
            loop = null;
            opacity.setValue(motion.skeleton.high);
        };

        const sub = subscribeReduceMotionChanges((reduced) => {
            if (cancelled) return;
            if (reduced) {
                stopLoop();
            } else if (isReduceMotionInitialized()) {
                startLoop();
            }
        });

        void sub.ready.then((reduced) => {
            if (cancelled) return;
            if (reduced) stopLoop();
            else startLoop();
        });

        return () => {
            cancelled = true;
            loop?.stop();
            sub.unsubscribe();
        };
    }, [opacity]);

    return (
        <Animated.View
            testID="skeleton"
            accessibilityRole="progressbar"
            accessibilityLabel={t('actions.loading')}
            style={[{ opacity }, style]}
        >
            {children}
        </Animated.View>
    );
}

/** A flat muted placeholder shape. */
export function SkeletonBlock({ width, height, rounded = radius.sm, style }: {
    width?: number | `${number}%`;
    height: number;
    rounded?: number;
    style?: StyleProp<ViewStyle>;
}) {
    return <View style={[{ width, height, borderRadius: rounded, backgroundColor: colors.bg3 }, style]} />;
}

/** Cover 3:4 plus two text lines, matching list rows. */
export function SkeletonRow({ coverHeight = 52 }: { coverHeight?: number }) {
    return (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm }}>
            <SkeletonBlock width={Math.round(coverHeight * 0.75)} height={coverHeight} />
            <View style={{ flex: 1, gap: space.sm }}>
                <SkeletonBlock width="60%" height={14} />
                <SkeletonBlock width="35%" height={12} />
            </View>
            <SkeletonBlock width={36} height={14} />
        </View>
    );
}
