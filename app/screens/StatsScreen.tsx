import { useCallback, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, CompositeNavigationProp } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import {
    getCompanies,
    getGenres,
    getHeatmap,
    getReleaseYears,
    getStatsSummary,
    getThemes,
    getTrend,
} from '../api/stats';
import {
    CompaniesResponse,
    CompanyRole,
    GenresResponse,
    HeatmapResponse,
    LibraryFilter,
    ReleaseYearsResponse,
    StatsSummary,
    ThemesResponse,
    TrendResponse,
} from '../types/api';
import { TabParamList, RootStackParamList } from '../navigation/types';
import { openGameDetail } from '../navigation/gameDetailNav';
import { colors } from '../theme/colors';
import { bodyFont, displayFont } from '../theme/fonts';
import { fs, capsLetterSpacing, radius, space } from '../theme/typography';
import { common, refreshColors } from '../theme/styles';
import { StatsSkeleton } from '../components/skeletons';
import FadeChip from '../components/FadeChip';
import ScreenHeader from '../components/ScreenHeader';
import SectionHeader from '../components/SectionHeader';
import ErrorBanner from '../components/ErrorBanner';
import StaleBanner from '../components/StaleBanner';
import SamplePreviewBanner from '../components/SamplePreviewBanner';
import { StatsHeatmap } from '../components/stats/StatsHeatmap';
import { StatsTrendLine } from '../components/stats/StatsTrendLine';
import { BreakdownBar, BreakdownList } from '../components/stats/StatsBreakdown';
import { useCachedFetch } from '../hooks/useCachedFetch';
import { useRetryOnReconnect } from '../hooks/useRetryOnReconnect';
import Cover from '../components/Cover';
import PressableScale from '../components/PressableScale';
import { InfoLabel } from '../components/InfoButton';
import { ChevronRightIcon } from '../components/icons/UiIcons';
import i18n from '../i18n';
import { useEmptyAccountStore } from '../store/emptyAccountStore';
import {
    companyCountKey,
    formatHours,
    periodDelta,
} from '../utils/statsFormat';
import {
    SAMPLE_PERIOD_DAYS, SAMPLE_STATS_SUMMARY, SAMPLE_HEATMAP, SAMPLE_TREND,
    SAMPLE_GENRES, SAMPLE_THEMES, SAMPLE_RELEASE_YEARS,
    SAMPLE_COMPANIES_DEVELOPER, SAMPLE_COMPANIES_PUBLISHER,
} from '../utils/sampleData';

const PERIODS = [7, 30, 90, 0] as const; // 0 = all-time (days=0)
type Period = typeof PERIODS[number];

type SummaryPayload = { summary: StatsSummary; heatmap: HeatmapResponse };
type BreakdownPayload = { genres: GenresResponse; themes: ThemesResponse; releaseYears: ReleaseYearsResponse };

const ROLES: readonly CompanyRole[] = ['developer', 'publisher'] as const;
const TOP_N = 5;

type StatsNavigationProp = CompositeNavigationProp<
    BottomTabNavigationProp<TabParamList, 'Stats'>,
    NativeStackNavigationProp<RootStackParamList>
>;

export default function StatsScreen() {
    const navigation = useNavigation<StatsNavigationProp>();
    const { t } = useTranslation('stats');

    const [days, setDays] = useState<Period>(7);
    const [role, setRole] = useState<CompanyRole>('developer');
    const [refreshing, setRefreshing] = useState(false);

    // Ranked lists are capped at TOP_N; these expand them to the full fetched set.
    const [gamesExpanded, setGamesExpanded] = useState(false);
    const [companiesExpanded, setCompaniesExpanded] = useState(false);

    const isEmpty = useEmptyAccountStore((s) => s.isEmpty);
    const [sampleDismissed, setSampleDismissed] = useState(false);
    const preview = isEmpty === true && !sampleDismissed;

    // The sample set is one fixed window, so the pills and the caption follow it
    // rather than the live selector. Fetch keys keep using `days` — their results
    // are discarded during preview anyway.
    const effectiveDays = preview ? SAMPLE_PERIOD_DAYS : days;

    const drill = (type: LibraryFilter['type'], value: string) => {
        if (preview) return;
        navigation.navigate('Main', {
            screen: 'Library',
            params: { screen: 'LibraryList', params: { filter: { type, value } }, pop: true },
        });
    };
    const openGame = (gameId: number, gameName: string | null, coverImageUrl: string | null | undefined) => {
        if (preview) return;
        openGameDetail(
            navigation,
            { gameId, gameName: gameName ?? undefined, coverImageUrl: coverImageUrl ?? null },
            'Stats',
        );
    };

    const selectPeriod = (p: Period) => {
        setDays(p);
        setGamesExpanded(false);
        setCompaniesExpanded(false);
    };

    // Period-bound: summary + heatmap share the user-selected window (one cache entry).
    const summaryQ = useCachedFetch<SummaryPayload>(
        `stats-summary:days=${days}`,
        async () => {
            const [summary, heatmap] = await Promise.all([getStatsSummary(days), getHeatmap(days)]);
            return { summary, heatmap };
        },
    );

    // Trend buckets by the selected period (server-derived granularity).
    const trendQ = useCachedFetch<TrendResponse>(
        `stats-trend:days=${days}`,
        () => getTrend(days),
    );

    // Period-bound breakdowns.
    const breakdownQ = useCachedFetch<BreakdownPayload>(
        `stats-breakdown:days=${days}`,
        async () => {
            const [genres, themes, releaseYears] = await Promise.all([
                getGenres(days), getThemes(days), getReleaseYears(days),
            ]);
            return { genres, themes, releaseYears };
        },
    );

    // Companies: role and period are both part of the key.
    const companiesQ = useCachedFetch<CompaniesResponse>(
        `stats-companies:days=${days}&role=${role}`,
        () => getCompanies(role, 10, days),
    );

    const summary = preview ? SAMPLE_STATS_SUMMARY : (summaryQ.data?.summary ?? null);
    const heatmap = preview ? SAMPLE_HEATMAP : (summaryQ.data?.heatmap ?? null);
    const trend = preview ? SAMPLE_TREND : trendQ.data;
    const genres = preview ? SAMPLE_GENRES : (breakdownQ.data?.genres ?? null);
    const themes = preview ? SAMPLE_THEMES : (breakdownQ.data?.themes ?? null);
    const releaseYears = preview ? SAMPLE_RELEASE_YEARS : (breakdownQ.data?.releaseYears ?? null);
    const companies = preview
        ? (role === 'developer' ? SAMPLE_COMPANIES_DEVELOPER : SAMPLE_COMPANIES_PUBLISHER)
        : companiesQ.data;

    // First load with no snapshot: show placeholders instead of empty dashes.
    const statsLoading = !preview && summaryQ.isLoading && summaryQ.data == null;

    const groups = [summaryQ, trendQ, breakdownQ, companiesQ];
    // One flag per fetch group so a partial failure can't be cleared by another
    // group's success; the banner shows if any group failed with no snapshot.
    const loadError = groups.some((g) => g.error != null);
    const hasAnyData = groups.some((g) => g.data != null);
    const noSnapshotError = !preview && !statsLoading && loadError && !hasAnyData;
    const retryFailed = useCallback(async (): Promise<boolean> => {
        const failed = groups.filter((g) => g.error != null);
        if (failed.length === 0) return true;
        const results = await Promise.all(failed.map((g) => g.refetch()));
        return results.every(Boolean);
    }, [summaryQ, trendQ, breakdownQ, companiesQ]);

    useRetryOnReconnect({ enabled: !preview && !statsLoading && loadError, onRetry: retryFailed });

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await Promise.all([
            summaryQ.refetch(),
            trendQ.refetch(),
            breakdownQ.refetch(),
            companiesQ.refetch(),
        ]);
        setRefreshing(false);
    }, [summaryQ, trendQ, breakdownQ, companiesQ]);

    const staleSyncTimes = groups
        .filter((g) => g.isStale && g.lastSyncTime != null)
        .map((g) => g.lastSyncTime as number);

    const trendMax = trend
        ? trend.buckets.reduce((m, b) => Math.max(m, b.total_seconds), 0)
        : 0;
    const decadeMax = releaseYears
        ? releaseYears.items.reduce((m, r) => Math.max(m, r.total_seconds), 0)
        : 0;

    return (
        <SafeAreaView style={common.safe} edges={['top']}>
            <ScreenHeader title={t('title')} />
            <ScrollView
                testID="statsScroll"
                contentContainerStyle={styles.content}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        {...refreshColors}
                    />
                }
            >
                {/* Period selector */}
                <Text style={common.label}>{t('period.label')}</Text>
                <View style={styles.pillRow}>
                    {PERIODS.map((p) => {
                        const active = effectiveDays === p;
                        return (
                            <FadeChip
                                key={p}
                                style={styles.pill}
                                active={active}
                                label={p === 0 ? t('period.max') : t('period.days', { days: p })}
                                onPress={() => selectPeriod(p)}
                                disabled={preview}
                            />
                        );
                    })}
                </View>

                {!preview && staleSyncTimes.length > 0 && (
                    <StaleBanner lastSyncTime={Math.min(...staleSyncTimes)} style={styles.errorWrap} />
                )}
                {!preview && !statsLoading && loadError && (
                    <ErrorBanner message={t('errors.load')} onRetry={retryFailed} style={styles.errorWrap} />
                )}

                {preview && (
                    <SamplePreviewBanner
                        onDismiss={() => setSampleDismissed(true)}
                        onAddSession={() => navigation.navigate('Main', { screen: 'AddSession' })}
                        style={styles.errorWrap}
                    />
                )}

                {statsLoading && <StatsSkeleton />}
                {!statsLoading && !noSnapshotError && (
                    <>
                        {/* ── OVERVIEW ── */}
                        <SectionHeader label={t('sections.overview')} style={styles.sectionHeader} />
                        <View style={styles.totalBlock}>
                            <View style={styles.totalRule} />
                            <View style={styles.totalBody}>
                                <Text style={styles.totalLabel}>{t('overview.total')}</Text>
                                <Text style={styles.totalValue}>{summary ? formatHours(summary.total_seconds) : '-'}</Text>
                                <View style={styles.totalMeta}>
                                    {summary && (
                                        <DeltaMetric total={summary.total_seconds} previous={summary.previous_total_seconds} />
                                    )}
                                    <Text style={styles.totalSub}>
                                        {effectiveDays === 0 ? t('overview.subtitleAll') : t('overview.subtitleDays', { days: effectiveDays })}
                                    </Text>
                                </View>
                            </View>
                        </View>
                        {summary && (
                            <View style={styles.tilesRow}>
                                <Tile label={t('overview.avgSession')} value={formatHours(summary.avg_session_seconds)} />
                                <View style={styles.tileDivider} />
                                <Tile label={t('overview.newGames')} value={String(summary.new_games_count)} />
                            </View>
                        )}

                        {/* Record: longest single session */}
                        {summary && summary.longest_session_seconds > 0 && (
                            <PressableScale
                                style={styles.recordRow}
                                disabled={preview || summary.longest_session_game_id == null}
                                onPress={() => summary.longest_session_game_id != null && openGame(
                                    summary.longest_session_game_id,
                                    summary.longest_session_game_name,
                                    summary.per_game.find((g) => g.game_id === summary.longest_session_game_id)?.cover_image_url,
                                )}
                            >
                                <Cover
                                    gameId={summary.longest_session_game_id}
                                    fallbackUri={summary.per_game.find((g) => g.game_id === summary.longest_session_game_id)?.cover_image_url}
                                    style={styles.recordCover}
                                    placeholderChar={summary.longest_session_game_name?.[0]}
                                />
                                <View style={styles.recordMeta}>
                                    <Text style={styles.recordLabel}>{t('overview.recordLabel')}</Text>
                                    {summary.longest_session_game_name && (
                                        <Text style={styles.recordGame} numberOfLines={2}>{summary.longest_session_game_name}</Text>
                                    )}
                                    <Text style={styles.recordValue}>{formatHours(summary.longest_session_seconds)}</Text>
                                </View>
                            </PressableScale>
                        )}

                        {/* ── GAMES ── */}
                        <SectionHeader label={t('sections.games')} style={styles.sectionHeader} />
                        {!summary || summary.per_game.length === 0 ? (
                            <Text style={common.stateText}>{t('empty.sessions')}</Text>
                        ) : (
                            (() => {
                                const rows = gamesExpanded ? summary.per_game : summary.per_game.slice(0, TOP_N);
                                return (
                                    <>
                                        {rows.map((item, i) => (
                                            <PressableScale
                                                key={item.game_id}
                                                disabled={preview}
                                                onPress={() => openGame(item.game_id, item.game_name, item.cover_image_url)}
                                                style={[styles.row, i < rows.length - 1 && styles.rowBorder]}
                                            >
                                                <Text style={styles.rank}>{String(i + 1).padStart(2, '0')}</Text>
                                                <Cover
                                                    gameId={item.game_id}
                                                    fallbackUri={item.cover_image_url}
                                                    style={styles.gameCover}
                                                    placeholderChar={item.game_name?.[0]}
                                                />
                                                <Text style={styles.gameName} numberOfLines={1}>{item.game_name}</Text>
                                                <Text style={styles.gameTime}>{formatHours(item.total_seconds)}</Text>
                                            </PressableScale>
                                        ))}
                                        {summary.per_game.length > TOP_N && (
                                            <ShowMoreToggle
                                                expanded={gamesExpanded}
                                                onPress={() => setGamesExpanded((v) => !v)}
                                            />
                                        )}
                                    </>
                                );
                            })()
                        )}

                        {/* ── WHEN YOU PLAY ── */}
                        <SectionHeader label={t('sections.whenYouPlay')} style={styles.sectionHeader} />
                        <InfoLabel label={t('labels.activity')} title={t('labels.activityTitle')} body={t('info.activity')} />
                        <StatsHeatmap key={`heat-${days}`} data={heatmap} />
                        <InfoLabel
                            label={trend ? t(`labels.trend.${trend.granularity}`) : t('labels.trends')}
                            title={t('labels.trends')}
                            body={t('info.trend')}
                        />
                        {!trend || trendMax === 0 ? (
                            <Text style={common.stateText}>{t('empty.data')}</Text>
                        ) : (
                            <StatsTrendLine key={`trend-${days}`} buckets={trend.buckets} granularity={trend.granularity} max={trendMax} />
                        )}

                        {/* ── YOUR TASTE ── */}
                        <SectionHeader label={t('sections.yourTaste')} style={styles.sectionHeader} />
                        <InfoLabel label={t('labels.genres')} body={t('info.genres')} />
                        <BreakdownList
                            items={genres ? genres.items.map((g) => ({ label: g.genre, seconds: g.total_seconds })) : null}
                            onItemPress={preview ? undefined : (label) => drill('genre', label)}
                            disabled={preview}
                            topN={TOP_N}
                        />

                        <InfoLabel label={t('labels.themes')} body={t('info.themes')} />
                        <BreakdownList
                            items={themes ? themes.items.map((item) => ({ label: item.theme, seconds: item.total_seconds })) : null}
                            onItemPress={preview ? undefined : (label) => drill('theme', label)}
                            disabled={preview}
                            topN={TOP_N}
                        />

                        <InfoLabel label={t('labels.decades')} body={t('info.decades')} />
                        {!releaseYears || releaseYears.items.length === 0 ? (
                            <Text style={common.stateText}>{t('empty.data')}</Text>
                        ) : (
                            releaseYears.items.map((item) => (
                                <BreakdownBar
                                    key={item.decade}
                                    label={item.decade}
                                    seconds={item.total_seconds}
                                    max={decadeMax}
                                    disabled={preview}
                                    onPress={preview ? undefined : () => drill('release_decade', item.decade)}
                                />
                            ))
                        )}

                        {/* ── CREATORS ── */}
                        <SectionHeader label={t('sections.creators')} style={styles.sectionHeader} />
                        <View style={styles.pillRow}>
                            {ROLES.map((r) => {
                                const active = role === r;
                                return (
                                    <FadeChip
                                        key={r}
                                        style={styles.pill}
                                        active={active}
                                        label={t(`roles.${r}`)}
                                        onPress={() => setRole(r)}
                                    />
                                );
                            })}
                        </View>
                        {!companies || companies.items.length === 0 ? (
                            <Text style={common.stateText}>{t('empty.data')}</Text>
                        ) : (
                            (() => {
                                const rows = companiesExpanded ? companies.items : companies.items.slice(0, TOP_N);
                                return (
                                    <>
                                        {rows.map((item, i) => (
                                            <PressableScale
                                                key={item.name}
                                                disabled={preview}
                                                onPress={() => drill(role, item.name)}
                                                style={[styles.row, i < rows.length - 1 && styles.rowBorder]}
                                            >
                                                <Text style={styles.rank}>{String(i + 1).padStart(2, '0')}</Text>
                                                <View style={styles.companyMain}>
                                                    <Text style={styles.gameName} numberOfLines={1}>{item.name}</Text>
                                                    <Text style={styles.companyMeta}>
                                                        {t(companyCountKey(i18n.language, item.game_count), { count: item.game_count })}
                                                    </Text>
                                                </View>
                                                <Text style={styles.gameTime}>{formatHours(item.total_seconds)}</Text>
                                                <ChevronRightIcon size={14} color={colors.text2} />
                                            </PressableScale>
                                        ))}
                                        {companies.items.length > TOP_N && (
                                            <ShowMoreToggle
                                                expanded={companiesExpanded}
                                                onPress={() => setCompaniesExpanded((v) => !v)}
                                            />
                                        )}
                                    </>
                                );
                            })()
                        )}
                    </>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

function DeltaMetric({ total, previous }: { total: number; previous: number }) {
    const delta = periodDelta(total, previous);
    if (!delta) return null;
    return (
        <Text style={[styles.metricItem, { color: delta.up ? colors.orange : colors.text2 }]}>
            {delta.text}
        </Text>
    );
}

function Tile({ label, value }: { label: string; value: string }) {
    return (
        <View style={styles.tile}>
            <Text style={styles.tileLabel}>{label}</Text>
            <Text style={styles.tileValue}>{value}</Text>
        </View>
    );
}

function ShowMoreToggle({ expanded, onPress }: { expanded: boolean; onPress: () => void }) {
    const { t } = useTranslation('stats');
    return (
        <TouchableOpacity style={styles.showMore} onPress={onPress} activeOpacity={0.7}>
            <Text style={styles.showMoreText}>{expanded ? t('showLess') : t('showMore')}</Text>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    content: { paddingHorizontal: space.xl, paddingBottom: space.md },

    sectionHeader: {
        marginTop: space.xl + space.sm,
        marginBottom: space.sm,
    },

    pillRow: { flexDirection: 'row', gap: space.sm },
    pill: {
        flex: 1,
        paddingVertical: 10,
        alignItems: 'center',
    },

    totalBlock: { flexDirection: 'row' },
    totalRule: { width: 3, backgroundColor: colors.orange },
    totalBody: { flex: 1, paddingLeft: space.md },
    totalLabel: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.text2, marginBottom: space.xs,
    },
    totalValue: {
        fontFamily: displayFont.bold, fontSize: 44, letterSpacing: -1,
        color: colors.orange,
    },
    totalMeta: {
        flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline',
        gap: space.sm, marginTop: space.sm,
    },
    totalSub: { fontFamily: bodyFont.regular, fontSize: fs.sm, color: colors.text2 },
    metricItem: { fontFamily: bodyFont.medium, fontSize: fs.sm, color: colors.text },

    tilesRow: {
        flexDirection: 'row', gap: space.md,
        marginTop: space.lg, paddingVertical: space.md,
        borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border,
    },
    tile: { flex: 1 },
    tileDivider: { width: 1, backgroundColor: colors.border },
    tileLabel: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.text2, marginBottom: space.xs,
    },
    tileValue: {
        fontFamily: displayFont.bold, fontSize: 24, letterSpacing: -1, color: colors.orange,
    },

    recordRow: {
        flexDirection: 'row', alignItems: 'center', gap: space.md,
        marginTop: space.lg, paddingVertical: space.md,
        borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border,
    },
    recordCover: {
        width: 54, height: 72, borderRadius: radius.sm, backgroundColor: colors.bg3,
    },
    recordMeta: { flex: 1, gap: space.xs },
    recordLabel: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.orange,
    },
    recordGame: {
        fontFamily: displayFont.bold, fontSize: fs.md, color: colors.text, lineHeight: 18,
    },
    recordValue: {
        fontFamily: displayFont.bold, fontSize: fs.lg, color: colors.orange,
    },

    row: {
        flexDirection: 'row', alignItems: 'center',
        paddingVertical: 12,
    },
    rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
    showMore: { paddingVertical: space.md, alignItems: 'center' },
    showMoreText: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        textTransform: 'uppercase', color: colors.orange,
    },
    rank: {
        width: 22, marginRight: space.sm,
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: 0,
        color: colors.text2,
    },
    gameCover: {
        width: 36, height: 48, borderRadius: radius.sm,
        backgroundColor: colors.bg3, marginRight: space.md,
    },
    gameName: { flex: 1, fontFamily: bodyFont.medium, fontSize: fs.md, color: colors.text, marginRight: space.sm },
    gameTime: { fontFamily: bodyFont.medium, fontSize: fs.md, color: colors.text2 },

    companyMain: { flex: 1 },
    companyMeta: {
        fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.text2,
        marginTop: 2,
    },

    errorWrap: { marginTop: 16 },
});
