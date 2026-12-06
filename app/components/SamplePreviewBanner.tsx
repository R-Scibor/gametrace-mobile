import { View, Text, TouchableOpacity, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors } from '../theme/colors';
import { displayFont, bodyFont } from '../theme/fonts';
import { fs, capsLetterSpacing, radius, space } from '../theme/typography';

type Props = {
    onDismiss: () => void;
    onAddSession: () => void;
    style?: StyleProp<ViewStyle>;
};

// Labels the fabricated preview on Dashboard / Library / Stats. Dismissal is the
// owning screen's local state — per screen, per app run, never persisted.
export default function SamplePreviewBanner({ onDismiss, onAddSession, style }: Props) {
    const { t } = useTranslation('common');

    return (
        <View style={[styles.banner, style]}>
            <View style={styles.rule} />
            <View style={styles.body}>
                <Text style={styles.label}>{t('sample.label')}</Text>
                <Text style={styles.text}>{t('sample.text')}</Text>
                <View style={styles.actions}>
                    <TouchableOpacity onPress={onAddSession} activeOpacity={0.85}>
                        <Text style={styles.cta}>{t('sample.cta')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={onDismiss} activeOpacity={0.85}>
                        <Text style={styles.dismiss}>{t('sample.dismiss')}</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    banner: {
        flexDirection: 'row', overflow: 'hidden',
        backgroundColor: colors.bg2, borderRadius: radius.md,
        borderWidth: 1, borderColor: colors.border,
    },
    rule: { width: 3, backgroundColor: colors.orange, opacity: 0.7 },
    body: { flex: 1, paddingHorizontal: space.md, paddingVertical: space.md },
    label: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs), color: colors.orange,
    },
    text: {
        fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.text2, marginTop: space.xs,
    },
    actions: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginTop: space.sm },
    cta: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs), color: colors.orange,
    },
    dismiss: { fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.text2 },
});
