import { View, Text, TouchableOpacity, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors } from '../theme/colors';
import { displayFont, bodyFont } from '../theme/fonts';
import { fs, space, capsLetterSpacing } from '../theme/typography';

type Props = {
    message?: string;
    label?: string;
    onRetry?: () => void;
    retryLabel?: string;
    style?: StyleProp<ViewStyle>;
};

export default function ErrorBanner({
    message: propMessage,
    label: propLabel,
    onRetry,
    retryLabel,
    style,
}: Props) {
    const { t } = useTranslation('common');
    const label = propLabel ?? t('errors.connectionLabel');
    const message = propMessage ?? t('errors.connectionMessage');

    return (
        <View style={[styles.container, style]}>
            <View style={styles.bar} />
            <View style={styles.body}>
                <Text style={styles.label}>{label}</Text>
                <Text style={styles.message}>{message}</Text>
                {onRetry && (
                    <TouchableOpacity
                        onPress={onRetry}
                        activeOpacity={0.7}
                        style={styles.retryBtn}
                        hitSlop={8}
                        accessibilityRole="button"
                    >
                        <Text style={styles.retryText}>{retryLabel ?? t('actions.retry')}</Text>
                    </TouchableOpacity>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
    },
    bar: { width: 2, backgroundColor: colors.warn },
    body: { flex: 1, paddingHorizontal: space.md, paddingVertical: space.xs },
    label: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.warn, marginBottom: space.xs,
    },
    message: {
        fontFamily: bodyFont.regular, fontSize: fs.sm, color: colors.text2, lineHeight: 18,
    },
    retryBtn: {
        alignSelf: 'flex-start',
        marginTop: space.sm,
        paddingVertical: space.xs,
    },
    retryText: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.orange,
    },
});
