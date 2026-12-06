import { useEffect, useMemo, useRef } from 'react';
import { Animated, Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import { motion } from '../theme/motion';
import { useReduceMotionRef } from '../hooks/useFade';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> };

/** Pressable with subtle scale and opacity feedback on the native driver. For list rows and covers. */
export default function PressableScale({ style, onPressIn, onPressOut, disabled, ...rest }: Props) {
    const progress = useRef(new Animated.Value(0)).current;
    const reduceMotion = useReduceMotionRef();

    useEffect(() => {
        if (disabled) {
            progress.setValue(0);
        }
    }, [disabled, progress]);

    const run = (toValue: number, duration: number) => {
        if (reduceMotion.current) {
            progress.setValue(toValue);
            return;
        }
        Animated.timing(progress, { toValue, duration, easing: motion.easing, useNativeDriver: true }).start();
    };

    const scale = useMemo(
        () => progress.interpolate({ inputRange: [0, 1], outputRange: [1, motion.pressScale] }),
        [progress],
    );
    const opacity = useMemo(
        () => progress.interpolate({ inputRange: [0, 1], outputRange: [1, motion.pressOpacity] }),
        [progress],
    );

    return (
        <AnimatedPressable
            {...rest}
            disabled={disabled}
            onPressIn={(e) => { run(1, motion.pressIn); onPressIn?.(e); }}
            onPressOut={(e) => { run(0, motion.pressOut); onPressOut?.(e); }}
            style={[style, { opacity, transform: [{ scale }] }]}
        />
    );
}
