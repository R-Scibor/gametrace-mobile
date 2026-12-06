import { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import PolicyLink from '../components/PolicyLink';
import { resolveServer } from '../api/resolveServer';
import { useServerStore } from '../store/serverStore';
import { OFFICIAL_SERVER_HOST } from '../config';
import { colors } from '../theme/colors';
import { displayFont, bodyFont } from '../theme/fonts';
import { fs, capsLetterSpacing, radius, space } from '../theme/typography';
import ScreenHeader from '../components/ScreenHeader';

const BULLET_KEYS = ['selfHost', 'bestEffort', 'data', 'auth'] as const;

export default function OfficialPolicyScreen({ onBack }: { onBack: () => void }) {
    const { t } = useTranslation('onboarding');
    const { t: tCommon } = useTranslation('common');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const setServerUrl = useServerStore((s) => s.setServerUrl);

    const onAccept = async () => {
        if (loading) return;
        setError(null);
        setLoading(true);
        try {
            // Explicit https: the official server must use TLS, and the scheme
            // also keeps resolveServer out of its plain-HTTP fallback branch.
            const result = await resolveServer(`https://${OFFICIAL_SERVER_HOST}`);
            if (result.status === 'ok') {
                setServerUrl(result.baseUrl);
            } else {
                // 'insecure' cannot occur with an explicit scheme; folded in defensively.
                setError(t('policy.error'));
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
            <ScreenHeader title={t('policy.title')} onBack={onBack} backLabel={tCommon('actions.back')} />
            <ScrollView contentContainerStyle={styles.content}>
                <Text style={styles.intro}>{t('policy.intro')}</Text>

                <View style={styles.bullets}>
                    {BULLET_KEYS.map((key) => (
                        <View key={key} style={styles.bulletRow}>
                            <Text style={styles.bulletText}>{t(`policy.bullets.${key}`)}</Text>
                        </View>
                    ))}
                </View>

                <View style={styles.policyBlock}>
                    <PolicyLink />
                </View>

                <View style={styles.errorSlot}>
                    {error && <Text style={styles.errorText}>{error}</Text>}
                </View>

                <TouchableOpacity
                    testID="officialAccept"
                    style={[styles.button, loading && styles.buttonDisabled]}
                    onPress={onAccept}
                    disabled={loading}
                    activeOpacity={0.8}
                >
                    <Text style={[styles.buttonText, loading && styles.buttonTextDisabled]}>
                        {loading ? t('policy.connecting') : t('policy.accept')}
                    </Text>
                </TouchableOpacity>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    content: { paddingHorizontal: space.xl, paddingBottom: space.xl },
    intro: { fontFamily: bodyFont.regular, fontSize: fs.md, color: colors.text2 },
    bullets: { marginTop: space.md },
    bulletRow: {
        paddingVertical: space.md,
        borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    bulletText: { fontFamily: bodyFont.regular, fontSize: fs.md, lineHeight: 20, color: colors.text },
    policyBlock: { marginTop: space.lg },
    errorSlot: { minHeight: 20, justifyContent: 'center', marginTop: space.md },
    errorText: { fontFamily: bodyFont.regular, fontSize: fs.sm, lineHeight: 18, color: colors.orange, textAlign: 'center' },
    button: { backgroundColor: colors.orange, borderRadius: radius.sm, paddingVertical: 15, alignItems: 'center', marginTop: space.sm },
    buttonDisabled: { backgroundColor: colors.bg4 },
    buttonText: {
        fontFamily: displayFont.bold, fontSize: fs.sm, letterSpacing: capsLetterSpacing(fs.sm),
        color: colors.buttonTextOnOrange,
    },
    buttonTextDisabled: { color: colors.text2 },
});
