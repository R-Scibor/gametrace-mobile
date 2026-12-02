import { ReactNode } from 'react';
import { Animated, StyleProp, StyleSheet, TextStyle, TouchableOpacity, TouchableOpacityProps, ViewStyle, View } from 'react-native';
import { useFade } from '../hooks/useFade';
import { colors } from '../theme/colors';

type Props = Omit<TouchableOpacityProps, 'style' | 'children'> & {
    label: string;
    active: boolean;
    /** Base box: padding, border width, radius and the inactive border color. */
    style?: StyleProp<ViewStyle>;
    /** Base text style with the inactive color. */
    textStyle?: StyleProp<TextStyle>;
    /** Border radius to mirror on the active overlay. */
    radius?: number;
    trailing?: ReactNode;
};

/**
 * Chip whose active state crossfades like the tab bar: an orange border layer and an orange text
 * layer fade in over the muted ones. Only opacity animates, so it runs on the native driver.
 */
export default function FadeChip({ label, active, style, textStyle, radius = 8, trailing, ...rest }: Props) {
    const progress = useFade(active);
    const inactiveOpacity = progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });

    return (
        <TouchableOpacity activeOpacity={0.85} accessibilityState={{ selected: active }} {...rest} style={style}>
            <Animated.View
                pointerEvents="none"
                style={[styles.border, { borderRadius: radius, opacity: progress }]}
            />
            <View style={styles.labelRow}>
                <View>
                    <Animated.Text style={[textStyle, { opacity: inactiveOpacity }]}>{label}</Animated.Text>
                    <Animated.Text
                        importantForAccessibility="no-hide-descendants"
                        accessibilityElementsHidden
                        pointerEvents="none"
                        style={[textStyle, styles.overlay, { color: colors.orange, opacity: progress }]}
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
    border: {
        position: 'absolute', top: -1, left: -1, right: -1, bottom: -1,
        borderWidth: 1, borderColor: colors.orange,
    },
    labelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    overlay: { position: 'absolute', left: 0, right: 0, top: 0, textAlign: 'center' },
});
