import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import Cover from './Cover';
import { Session } from '../types/api';
import { colors } from '../theme/colors';
import { displayFont, bodyFont } from '../theme/fonts';
import { fs, capsLetterSpacing, radius, space } from '../theme/typography';
import { ROW_MIN, ROW_GAP, coverSizeForRow } from '../utils/dashboardLayout';
import { formatDuration } from '../utils/duration';
import i18n from '../i18n';
import { intlLocale } from '../i18n/resolve';

const fmtDateShort = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString(intlLocale(i18n.language), { day: '2-digit', month: 'short' });
};

type Props = {
    session: Session;
    rowHeight?: number;
    /** Omitted for sample-preview rows, which must not be pressable at all. */
    onPress?: () => void;
};

export default function RecentSessionRow({ session, rowHeight = ROW_MIN, onPress }: Props) {
    const { t } = useTranslation('dashboard');
    const isError = session.status === 'ERROR';
    const coverSize = coverSizeForRow(rowHeight);

    const body = (
        <>
            <Cover
                gameId={session.game_id}
                fallbackUri={session.game.cover_image_url}
                style={[styles.sessionCover, coverSize]}
                placeholderChar={session.game.primary_name?.[0]}
            />
            <View style={styles.sessionBody}>
                <Text style={styles.sessionName} numberOfLines={1}>{session.game.primary_name}</Text>
                <View style={styles.sessionMetaRow}>
                    <Text style={styles.sessionSource}>
                        {session.source === 'BOT' ? t('source.bot') : t('source.manual')}
                    </Text>
                    <Text style={styles.sessionDate}>{fmtDateShort(session.start_time)}</Text>
                </View>
            </View>
            {isError ? (
                <Text style={styles.errorBadge}>{t('errorBadge')}</Text>
            ) : (
                <Text style={styles.sessionDuration}>{formatDuration(session.duration_seconds)}</Text>
            )}
        </>
    );

    const style = [styles.sessionRow, { height: rowHeight }, isError && styles.sessionRowError];

    if (!onPress) return <View testID="recentSessionRow" style={style}>{body}</View>;

    return (
        <TouchableOpacity testID="recentSessionRow" onPress={onPress} activeOpacity={0.85} style={style}>
            {body}
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    sessionRow: {
        marginHorizontal: space.xl, marginBottom: ROW_GAP,
        flexDirection: 'row', alignItems: 'center', gap: space.md,
        paddingHorizontal: space.md, paddingVertical: space.sm,
        borderRadius: radius.md, backgroundColor: colors.bg2,
        borderWidth: 1, borderColor: colors.border,
    },
    sessionRowError: { backgroundColor: colors.warnTint, borderColor: colors.warnBorder },
    sessionCover: { borderRadius: 4, backgroundColor: colors.bg3 },
    sessionBody: { flex: 1, minWidth: 0 },
    sessionName: { fontFamily: bodyFont.medium, fontSize: fs.md, color: colors.text },
    sessionMetaRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: 2 },
    sessionSource: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs), color: colors.text3,
    },
    sessionDate: { fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.text2 },
    sessionDuration: { fontFamily: displayFont.bold, fontSize: fs.md, color: colors.text },
    errorBadge: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs), color: colors.warn,
    },
});
