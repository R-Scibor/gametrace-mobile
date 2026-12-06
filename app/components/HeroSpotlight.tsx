import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import PressableScale from './PressableScale';
import { showHeroAvg } from '../utils/dashboardLayout';
import Cover from './Cover';
import { GameStats, Session } from '../types/api';
import { colors } from '../theme/colors';
import { displayFont, bodyFont } from '../theme/fonts';
import { fs, capsLetterSpacing, radius, space } from '../theme/typography';
import i18n from '../i18n';
import { formatShortDate } from '../utils/dateFormat';

const fmtHours = (seconds: number) => (seconds / 3600).toFixed(1);

const fmtRecency = (iso: string) => {
    const then = new Date(iso);
    const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const days = Math.round((startOfDay(new Date()) - startOfDay(then)) / 86400000);
    if (days <= 0) return i18n.t('dashboard:hero.playedToday');
    if (days === 1) return i18n.t('dashboard:hero.playedYesterday');
    if (days < 7) return i18n.t('dashboard:hero.playedDaysAgo', { days });
    const date = formatShortDate(iso, i18n.language);
    return i18n.t('dashboard:hero.playedOn', { date });
};

type Props = {
    session: Session;
    stats: GameStats | null;
    onPress: () => void;
    /** Sample-preview mode: render normally but swallow taps. */
    disabled?: boolean;
    height?: number;
};

export default function HeroSpotlight({ session, stats, onPress, disabled, height = 124 }: Props) {
    const { t } = useTranslation('dashboard');
    const { width } = useWindowDimensions();
    const showAvg = showHeroAvg(width);
    const avgSeconds = stats && stats.session_count > 0
        ? stats.total_seconds / stats.session_count
        : null;

    return (
        <PressableScale onPress={onPress} disabled={disabled} style={styles.card}>
            <View style={[styles.row, { height }]}>
                <View style={styles.coverWrap}>
                    <Cover
                        gameId={session.game_id}
                        fallbackUri={session.game.cover_image_url}
                        style={styles.cover}
                        placeholderChar={session.game.primary_name?.[0]}
                    />
                </View>
                <View style={styles.meta}>
                    <Text style={styles.name} numberOfLines={1}>{session.game.primary_name}</Text>
                    <Text style={styles.recency}>{fmtRecency(session.end_time ?? session.start_time)}</Text>
                    <View style={styles.bottom}>
                        <View>
                            <Text maxFontSizeMultiplier={HERO_FONT_CAP} style={styles.statLabel}>{t('hero.total')}</Text>
                            <View style={styles.bigRow}>
                                <Text maxFontSizeMultiplier={HERO_FONT_CAP} style={styles.big}>{stats ? fmtHours(stats.total_seconds) : '-'}</Text>
                                {stats ? <Text maxFontSizeMultiplier={HERO_FONT_CAP} style={styles.bigUnit}>h</Text> : null}
                            </View>
                        </View>
                        <View style={styles.sideStats}>
                            <View>
                                <Text maxFontSizeMultiplier={HERO_FONT_CAP} style={styles.statLabel}>{t('hero.sessions')}</Text>
                                <Text maxFontSizeMultiplier={HERO_FONT_CAP} style={styles.statValue}>{stats ? stats.session_count : '-'}</Text>
                            </View>
                            {showAvg && (
                                <View>
                                    <Text maxFontSizeMultiplier={HERO_FONT_CAP} style={styles.statLabel}>{t('hero.avgSession')}</Text>
                                    <Text maxFontSizeMultiplier={HERO_FONT_CAP} style={styles.statValue}>{avgSeconds != null ? `${fmtHours(avgSeconds)}h` : '-'}</Text>
                                </View>
                            )}
                        </View>
                    </View>
                </View>
            </View>
        </PressableScale>
    );
}

// The hero packs a big number and two stats on one row: cap system font scaling so they never collide.
const HERO_FONT_CAP = 1.1;

const styles = StyleSheet.create({
    card: {
        marginHorizontal: space.xl, marginBottom: space.md,
        backgroundColor: colors.bg2, borderRadius: radius.md, overflow: 'hidden',
        borderWidth: 1, borderColor: colors.border,
    },
    row: { flexDirection: 'row' },
    coverWrap: { height: '100%', aspectRatio: 264 / 362 },
    cover: { width: '100%', height: '100%' },
    meta: { flex: 1, paddingHorizontal: space.md, paddingVertical: space.sm, gap: space.xs },
    name: { fontFamily: displayFont.bold, fontSize: fs.xl, letterSpacing: -0.3, color: colors.text, lineHeight: 24 },
    recency: { fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.text2 },
    bottom: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 'auto' },
    statLabel: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.text2, marginBottom: 2,
    },
    bigRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.xs },
    big: {
        fontFamily: displayFont.bold, fontSize: 28, letterSpacing: -0.5, color: colors.orange, lineHeight: 30,
        fontVariant: ['tabular-nums'],
    },
    bigUnit: { fontFamily: displayFont.regular, fontSize: fs.sm, color: colors.text2 },
    sideStats: { marginLeft: 'auto', flexDirection: 'row', gap: space.md, paddingBottom: 1 },
    statValue: { fontFamily: displayFont.bold, fontSize: fs.sm, color: colors.text2, fontVariant: ['tabular-nums'] },
});
