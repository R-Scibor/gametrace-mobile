import type { ReactNode } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ChevronLeftIcon } from './icons/UiIcons';
import { colors } from '../theme/colors';
import { displayFont } from '../theme/fonts';
import { common } from '../theme/styles';
import { fs, capsLetterSpacing, space } from '../theme/typography';

type Props = {
    title: string;
    onBack?: () => void;
    backLabel?: string;
    right?: ReactNode;
};

export default function ScreenHeader({ title, onBack, backLabel, right }: Props) {
    const { t } = useTranslation('common');

    return (
        <View style={styles.header}>
            {onBack ? (
                <View style={styles.topRow}>
                    <TouchableOpacity
                        style={styles.backButton}
                        onPress={onBack}
                        hitSlop={12}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityLabel={backLabel ?? t('actions.back')}
                    >
                        <ChevronLeftIcon size={14} color={colors.text2} />
                        {backLabel ? <Text style={common.back}>{backLabel}</Text> : null}
                    </TouchableOpacity>
                    <Text style={[styles.eyebrow, styles.eyebrowInline]}>GAMETRACE</Text>
                </View>
            ) : (
                <Text style={styles.eyebrow}>GAMETRACE</Text>
            )}
            <View style={styles.titleRow}>
                <Text style={styles.title}>{title}</Text>
                {right}
            </View>
            <View style={styles.headerAccent} />
        </View>
    );
}

const styles = StyleSheet.create({
    header: {
        marginHorizontal: space.xl,
        paddingTop: 0,
        paddingBottom: space.md,
        marginBottom: space.md,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
    },
    headerAccent: {
        position: 'absolute',
        left: 0,
        bottom: -1,
        width: 64,
        height: 1,
        backgroundColor: colors.orange,
    },
    topRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: space.md,
        marginBottom: space.xs,
    },
    backButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.xs,
        flexShrink: 1,
    },
    eyebrow: {
        fontFamily: displayFont.bold,
        fontSize: fs.xs,
        letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.orange,
        marginBottom: space.xs,
    },
    eyebrowInline: {
        marginBottom: 0,
    },
    titleRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        gap: space.md,
    },
    title: {
        fontFamily: displayFont.bold,
        fontSize: fs.xl,
        letterSpacing: -0.5,
        color: colors.text,
    },
});
