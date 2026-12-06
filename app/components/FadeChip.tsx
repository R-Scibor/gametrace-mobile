import { ReactNode, useMemo } from 'react';
import { Animated, StyleProp, StyleSheet, TextStyle, TouchableOpacity, TouchableOpacityProps, ViewStyle, View } from 'react-native';
import { useFade } from '../hooks/useFade';
import { colors } from '../theme/colors';
import { displayFont } from '../theme/fonts';
import { capsLetterSpacing, fs, radius as themeRadius } from '../theme/typography';

type Props = Omit<TouchableOpacityProps, 'style' | 'children'> & {
    label: string;
    active: boolean;
    /** Optional box style overrides (layout, padding, etc.). */
    style?: StyleProp<ViewStyle>;
    /** Optional text style overrides. */
    textStyle?: StyleProp<TextStyle>;
    /** Border radius to mirror on the active overlay. */
    radius?: number;
    trailing?: ReactNode;
};

/**
 * Chip whose active state crossfades like the tab bar: an orange border layer and an orange text
 * layer fade in over the muted ones. Only opacity animates, so it runs on the native driver.
 */
export default function FadeChip({
    label,
    active,
    style,
    textStyle,
    radius = themeRadius.md,
    trailing,
    accessibilityState,
    ...rest
}: Props) {
    const progress = useFade(active);
    const inactiveOpacity = useMemo(
        () => progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
        [progress],
    );

    return (
        <TouchableOpacity
            activeOpacity={0.85}
            {...rest}
            accessibilityState={{ ...accessibilityState, selected: active }}
            style={[styles.chip, style]}
        >
            <Animated.View
                pointerEvents="none"
                style={[styles.border, { borderRadius: radius, opacity: progress }]}
            />
            <View style={styles.labelRow}>
                <View>
                    <Animated.Text style={[styles.label, textStyle, { opacity: inactiveOpacity }]}>
                        {label}
                    </Animated.Text>
                    <Animated.Text
                        importantForAccessibility="no-hide-descendants"
                        accessibilityElementsHidden
                        pointerEvents="none"
                        style={[styles.label, textStyle, styles.overlay, { color: colors.orange, opacity: progress }]}
                    >
                        {label}
                    </Animated.Text>
                </View>
                {trailing}
            </View>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    chip: {
        borderWidth: 1,
        borderColor: colors.borderBright,
        borderRadius: themeRadius.md,
        backgroundColor: 'transparent',
    },
    label: {
        fontFamily: displayFont.bold,
        fontSize: fs.xs,
        letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.text2,
    },
    border: {
        position: 'absolute', top: -1, left: -1, right: -1, bottom: -1,
        borderWidth: 1, borderColor: colors.orange,
    },
    labelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    overlay: { position: 'absolute', left: 0, right: 0, top: 0, textAlign: 'center' },
});
