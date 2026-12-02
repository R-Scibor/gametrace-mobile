import { View, Text, TouchableOpacity, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors } from '../theme/colors';
import { displayFont, bodyFont } from '../theme/fonts';
import { fs, capsLetterSpacing, radius, space } from '../theme/typography';
import { DISCORD_INVITE_URL } from '../config';

type Props = {
    onAddBot: () => void;
    onAddSession: () => void;
    onVoice: () => void;
    style?: StyleProp<ViewStyle>;
};

// Occupies the dashboard hero slot while the account has no tracked history.
// Shown for ERROR-only accounts too, so it keys off the store flag rather than
// the sample-preview condition.
export default function GetStartedCard({ onAddBot, onAddSession, onVoice, style }: Props) {
    const { t } = useTranslation('onboarding');

    const steps = [
        DISCORD_INVITE_URL ? { key: 'bot', label: t('getStarted.bot'), onPress: onAddBot } : null,
        { key: 'session', label: t('getStarted.session'), onPress: onAddSession },
        { key: 'voice', label: t('getStarted.voice'), onPress: onVoice },
    ].filter((s): s is { key: string; label: string; onPress: () => void } => s != null);

    return (
        <View style={[styles.card, style]}>
            <Text style={styles.title}>{t('getStarted.title')}</Text>
            <Text style={styles.intro}>{t('getStarted.intro')}</Text>
            {steps.map((step, index) => (
                <TouchableOpacity
                    key={step.key}
                    onPress={step.onPress}
                    activeOpacity={0.85}
                    style={styles.step}
                >
                    <View style={styles.stepNumCircle}>
                        <Text style={styles.stepNum}>{index + 1}</Text>
                    </View>
                    <Text style={styles.stepLabel}>{step.label}</Text>
                    <View style={styles.chevron} />
                </TouchableOpacity>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        marginHorizontal: space.xl, marginBottom: space.md,
        backgroundColor: colors.bg2, borderRadius: radius.md,
        borderWidth: 1, borderColor: colors.orange,
        paddingHorizontal: space.lg, paddingVertical: space.md,
    },
    title: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs), color: colors.orange,
    },
    intro: {
        fontFamily: bodyFont.regular, fontSize: fs.sm, color: colors.text2,
        marginTop: space.xs, marginBottom: space.md,
    },
    step: {
        flexDirection: 'row', alignItems: 'center', gap: space.md,
        paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: colors.border,
    },
    stepNumCircle: {
        width: 22, height: 22, borderRadius: 11,
        borderWidth: 1, borderColor: colors.orange,
        alignItems: 'center', justifyContent: 'center',
    },
    stepNum: {
        fontFamily: displayFont.bold, fontSize: fs.sm, color: colors.orange, lineHeight: 16,
    },
    stepLabel: { flex: 1, fontFamily: bodyFont.medium, fontSize: fs.md, color: colors.text },
    chevron: {
        width: 7, height: 7,
        borderTopWidth: 1.5, borderRightWidth: 1.5, borderColor: colors.text2,
        transform: [{ rotate: '45deg' }], marginRight: 2,
    },
});
