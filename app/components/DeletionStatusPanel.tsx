import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { daysLeftUntil, formatPurgeDateOnly } from '../utils/accountDeletion';
import { pluralForm } from '../utils/plural';
import { colors } from '../theme/colors';
import { bodyFont, displayFont } from '../theme/fonts';
import { fs, capsLetterSpacing, space } from '../theme/typography';

type DeletionStatus = {
    purge_at: string;
    days_left: number;
};

export default function DeletionStatusPanel({ status }: { status: DeletionStatus }) {
    const { t, i18n } = useTranslation('account');
    const days = daysLeftUntil(status.purge_at, status.days_left);
    const date = formatPurgeDateOnly(status.purge_at);

    return (
        <View style={styles.panel}>
            <View style={styles.panelItem}>
                <Text style={styles.panelLabel}>{t('status.purgeLabel')}</Text>
                <Text style={styles.panelValue}>{t('status.purgeValue', { date })}</Text>
            </View>
            <View style={styles.panelItem}>
                <Text style={styles.panelLabel}>{t('status.daysLeftLabel')}</Text>
                <Text style={styles.panelValue}>
                    {t(`status.daysLeft${pluralForm(i18n.language, days)}`, { count: days })}
                </Text>
            </View>
            <Text style={styles.panelNote}>{t('status.purgeNote')}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    panel: { marginTop: space.lg },
    panelItem: {
        paddingVertical: space.md, gap: 4,
        borderTopWidth: 1, borderTopColor: colors.border,
    },
    panelLabel: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.text2,
    },
    panelValue: {
        fontFamily: bodyFont.regular, fontSize: fs.md, color: colors.text, lineHeight: 20,
    },
    panelNote: {
        fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.text2, lineHeight: 17,
        paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.border,
    },
});
