import { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl, Linking, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, CompositeNavigationProp } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { TabParamList, RootStackParamList } from '../navigation/types';
import { openGameDetail } from '../navigation/gameDetailNav';
import { useDashboard } from '../hooks/useDashboard';
import { useRecentSessions } from '../hooks/useRecentSessions';
import { useGameStats } from '../hooks/useGameStats';
import { useRetryOnReconnect } from '../hooks/useRetryOnReconnect';
import LiveTimer from '../components/LiveTimer';
import PulsingDot from '../components/PulsingDot';
import HeroSpotlight from '../components/HeroSpotlight';
import RecentSessionRow from '../components/RecentSessionRow';
import GetStartedCard from '../components/GetStartedCard';
import SamplePreviewBanner from '../components/SamplePreviewBanner';
import Cover from '../components/Cover';
import ErrorBanner from '../components/ErrorBanner';
import StaleBanner from '../components/StaleBanner';
import { Session } from '../types/api';
import { common, refreshColors } from '../theme/styles';
import { DashboardSkeleton } from '../components/skeletons';
import { colors } from '../theme/colors';
import { displayFont, bodyFont } from '../theme/fonts';
import { fs, capsLetterSpacing, radius, space } from '../theme/typography';
import { useEmptyAccountStore } from '../store/emptyAccountStore';
import { DISCORD_INVITE_URL } from '../config';
import {
    SAMPLE_DASHBOARD, SAMPLE_SESSIONS, SAMPLE_LAST_SESSION, SAMPLE_GAME_STATS,
} from '../utils/sampleData';
import { computeRecentLayout, heroHeightFor, LIST_BOTTOM_PADDING } from '../utils/dashboardLayout';
import i18n from '../i18n';
import { intlLocale } from '../i18n/resolve';

const fmtHours = (seconds: number) => (seconds / 3600).toFixed(1);

const fmtTimeShort = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleTimeString(intlLocale(i18n.language), { hour: '2-digit', minute: '2-digit' });
};

const fmtHeaderDate = () => {
    const d = new Date();
    return d.toLocaleDateString(intlLocale(i18n.language), { weekday: 'short', day: '2-digit', month: 'short' }).toUpperCase();
};

type DashboardNavigationProp = CompositeNavigationProp<
    BottomTabNavigationProp<TabParamList, 'Dashboard'>,
    NativeStackNavigationProp<RootStackParamList>
>;

export default function DashboardScreen() {
    const navigation = useNavigation<DashboardNavigationProp>();
    const { t } = useTranslation('dashboard');
    const { data, loading, error, isStale, lastSyncTime, refresh } = useDashboard();
    const {
        data: recents, loading: recentsLoading, isStale: recentsStale,
        lastSyncTime: recentsLastSync, error: recentsError, refresh: refreshRecents,
    } = useRecentSessions(data?.active_session?.id ?? null);
    const [refreshing, setRefreshing] = useState(false);
    // Measure the viewport and the list's top edge, never the list itself: a flex:1
    // region grows with its rows, which would feed back into the row count.
    const [viewportHeight, setViewportHeight] = useState(0);
    const [listTop, setListTop] = useState(0);
    const { height: windowHeight } = useWindowDimensions();
    const heroHeight = heroHeightFor(windowHeight);

    const lastPlayed = !data?.active_session
        ? recents.find((s) => s.status === 'COMPLETED') ?? null
        : null;
    const { data: spotlightStats } = useGameStats(lastPlayed?.game_id);

    const setIsEmpty = useEmptyAccountStore((s) => s.setIsEmpty);
    const resetIsEmpty = useEmptyAccountStore((s) => s.reset);
    const isEmpty = useEmptyAccountStore((s) => s.isEmpty);
    const [sampleDismissed, setSampleDismissed] = useState(false);

    const hasCompletedRecent = recents.some((s) => s.status === 'COMPLETED');
    const hasSummaryHistory = Boolean(
        data && (
            data.active_session ||
            (data.pending_errors?.length ?? 0) > 0 ||
            data.total_seconds_today > 0 ||
            data.total_seconds_7d > 0 ||
            data.total_seconds_30d > 0
        ),
    );

    // Publish only once BOTH inputs have real snapshots. Gating on
    // recentsLoading alone would publish `true` when recents hold `initialData: []`
    // after a failed first fetch (recentsLastSync stays null). A stale snapshot
    // (isStale with recentsLastSync set) is still a valid snapshot.
    // Never publish `true` when summary already shows history: a contradictory
    // empty recents list must leave the store undetermined (`null`).
    useEffect(() => {
        if (loading || !data || recentsLoading || recentsLastSync == null || recentsError) return;
        if (hasCompletedRecent) {
            setIsEmpty(false);
            return;
        }
        if (hasSummaryHistory) {
            if (isEmpty === true) resetIsEmpty();
            return;
        }
        setIsEmpty(true);
    }, [
        loading, data, recentsLoading, recentsLastSync, recentsError,
        hasCompletedRecent, hasSummaryHistory, isEmpty, setIsEmpty, resetIsEmpty,
    ]);

    // When a dashboard poll lands while recents still lack a snapshot (e.g.
    // after an offline first load) or contradict summary history with an empty
    // list, retry recents once per dashboard sync.
    const isContradictoryEmpty = hasSummaryHistory && recents.length === 0;
    const prevDashboardSyncRef = useRef<number | null>(null);
    useEffect(() => {
        if (lastSyncTime == null || lastSyncTime === prevDashboardSyncRef.current) return;
        prevDashboardSyncRef.current = lastSyncTime;
        if ((recentsLastSync == null || isContradictoryEmpty) && !recentsLoading) {
            void refreshRecents();
        }
    }, [lastSyncTime, recentsLastSync, isContradictoryEmpty, recentsLoading, refreshRecents]);

    // The card also covers ERROR-only accounts, which still need guidance.
    const showGetStarted = isEmpty === true;
    // The preview must never cover real rows the user has to act on.
    const preview = isEmpty === true && recents.length === 0 && !sampleDismissed;

    // Oldest sync time among stale resources — never overclaim freshness.
    const staleSyncTimes = [
        isStale ? lastSyncTime : null,
        recentsStale ? recentsLastSync : null,
    ].filter((t): t is number => t != null);

    const onPullRefresh = useCallback(async () => {
        setRefreshing(true);
        await Promise.all([refresh(), refreshRecents()]);
        setRefreshing(false);
    }, [refresh, refreshRecents]);

    const retryFirstLoad = useCallback(async () => {
        const [summaryOk] = await Promise.all([refresh(), refreshRecents()]);
        return summaryOk;
    }, [refresh, refreshRecents]);

    useRetryOnReconnect({
        enabled: Boolean(error && !data),
        onRetry: retryFirstLoad,
    });

    const openActive = () => {
        if (data?.active_session) {
            openGameDetail(
                navigation,
                {
                    gameId: data.active_session.game_id,
                    gameName: data.active_session.game_name,
                    coverImageUrl: data.active_session.cover_image_url,
                },
                'Dashboard',
            );
        }
    };

    const openErrors = () => {
        const first = data?.pending_errors?.[0];
        if (first) navigation.navigate('EditSession', { sessionId: first.id, status: 'ERROR' });
    };

    const openSessionGame = (s: Session) => {
        openGameDetail(
            navigation,
            {
                gameId: s.game_id,
                gameName: s.game?.primary_name,
                coverImageUrl: s.game?.cover_image_url,
            },
            'Dashboard',
        );
    };

    const openSession = (s: Session) => {
        if (s.status === 'ERROR') {
            navigation.navigate('EditSession', { sessionId: s.id, status: 'ERROR' });
        } else {
            openSessionGame(s);
        }
    };

    const header = (
        <View style={styles.header}>
            <View>
                <Text style={styles.eyebrow}>GAMETRACE</Text>
                <Text style={styles.title}>{t('title')}</Text>
            </View>
            <Text style={styles.headerDate}>{fmtHeaderDate()}</Text>
            <View style={styles.headerAccent} />
        </View>
    );

    if (loading && !data) {
        return (
            <SafeAreaView style={styles.safe} edges={['top']}>
                {header}
                <DashboardSkeleton />
            </SafeAreaView>
        );
    }

    if (error && !data) {
        return (
            <SafeAreaView style={styles.safe} edges={['top']}>
                {header}
                <ErrorBanner
                    onRetry={() => { void refresh(); void refreshRecents(); }}
                    style={styles.staleWrap}
                />
            </SafeAreaView>
        );
    }

    const today = preview ? SAMPLE_DASHBOARD.total_seconds_today : (data?.total_seconds_today ?? 0);
    const week = preview ? SAMPLE_DASHBOARD.total_seconds_7d : (data?.total_seconds_7d ?? 0);
    const month = preview ? SAMPLE_DASHBOARD.total_seconds_30d : (data?.total_seconds_30d ?? 0);

    const listHeight = viewportHeight > 0 ? Math.max(0, viewportHeight - listTop - LIST_BOTTOM_PADDING) : 0;
    const { visibleCount, rowHeight } = computeRecentLayout(listHeight, recents.length);
    const { visibleCount: sampleVisibleCount, rowHeight: sampleRowHeight } = computeRecentLayout(
        listHeight,
        SAMPLE_SESSIONS.length,
    );
    const pendingCount = data?.pending_errors?.length ?? 0;

    return (
        <SafeAreaView style={styles.safe} edges={['top']}>
            <ScrollView
                testID="dashboardScroll"
                onLayout={(e) => setViewportHeight(e.nativeEvent.layout.height)}
                contentContainerStyle={[styles.content, { flexGrow: 1 }]}
                alwaysBounceVertical
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onPullRefresh}
                        {...refreshColors}
                    />
                }
            >
                {/* Header */}
                {header}

                {!preview && staleSyncTimes.length > 0 && (
                    <StaleBanner lastSyncTime={Math.min(...staleSyncTimes)} style={styles.staleWrap} />
                )}

                {showGetStarted && (
                    <GetStartedCard
                        onAddBot={() => { if (DISCORD_INVITE_URL) Linking.openURL(DISCORD_INVITE_URL); }}
                        onAddSession={() => navigation.navigate('Main', { screen: 'AddSession' })}
                        onVoice={() => navigation.navigate('Voice')}
                    />
                )}

                {preview && (
                    <SamplePreviewBanner
                        onDismiss={() => setSampleDismissed(true)}
                        onAddSession={() => navigation.navigate('Main', { screen: 'AddSession' })}
                        style={styles.staleWrap}
                    />
                )}

                {/* Active session */}
                {data?.active_session && (
                    <TouchableOpacity activeOpacity={0.85} onPress={openActive} style={styles.activeCard}>
                        <View style={styles.activeRow}>
                            <View style={styles.coverWrap}>
                                <Cover
                                    gameId={data.active_session.game_id}
                                    fallbackUri={data.active_session.cover_image_url}
                                    style={styles.cover}
                                    placeholderChar={data.active_session.game_name?.[0]}
                                />
                            </View>
                            <View style={styles.activeMeta}>
                                <View style={styles.liveRow}>
                                    <PulsingDot />
                                    <Text style={styles.liveLabel}>{t('activeSession')}</Text>
                                </View>
                                <Text style={styles.activeName} numberOfLines={1}>
                                    {data.active_session.game_name}
                                </Text>
                                <LiveTimer
                                    startIso={data.active_session.start_time}
                                    style={styles.timer}
                                />
                                <Text style={styles.activeStartedAt}>
                                    {t('startedAt', { time: fmtTimeShort(data.active_session.start_time) })}
                                </Text>
                            </View>
                        </View>
                    </TouchableOpacity>
                )}

                {/* Idle spotlight: last played game */}
                {preview ? (
                    <HeroSpotlight
                        session={SAMPLE_LAST_SESSION}
                        stats={SAMPLE_GAME_STATS(SAMPLE_LAST_SESSION.game_id) ?? null}
                        onPress={() => {}}
                        disabled
                        height={heroHeight}
                    />
                ) : lastPlayed && (
                    <HeroSpotlight
                        session={lastPlayed}
                        stats={spotlightStats}
                        onPress={() => openSessionGame(lastPlayed)}
                        height={heroHeight}
                    />
                )}

                {/* Error banner */}
                {pendingCount > 0 && (
                    <TouchableOpacity testID="pending-errors-banner" activeOpacity={0.85} onPress={openErrors} style={styles.errorBanner}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.errorTitle}>
                                {pendingCount === 1
                                    ? t('errors.countOne', { count: pendingCount })
                                    : t('errors.countOther', { count: pendingCount })}
                            </Text>
                            <Text style={styles.errorSub}>{t('errors.sub')}</Text>
                        </View>
                        <Text style={styles.errorAction}>{t('errors.fix')}</Text>
                    </TouchableOpacity>
                )}

                {/* Stat tiles */}
                <View style={styles.tilesRow}>
                    <StatTile label={t('tiles.today')} value={fmtHours(today)} unit="h" seconds={today} />
                    <StatTile label={t('tiles.week')} value={fmtHours(week)} unit="h" seconds={week} />
                    <StatTile label={t('tiles.month')} value={fmtHours(month)} unit="h" seconds={month} />
                </View>

                {/* Recent sessions */}
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionLabel}>{t('recentSessions')}</Text>
                    <View style={styles.sectionRule} />
                </View>

                <View
                    testID="listRegion"
                    style={styles.listRegion}
                    onLayout={(e) => setListTop(e.nativeEvent.layout.y)}
                >
                    {preview ? (
                        SAMPLE_SESSIONS.slice(0, sampleVisibleCount).map((s, i) => (
                            <RecentSessionRow
                                key={s.id}
                                session={s}
                                rowHeight={sampleRowHeight}
                                showDivider={i < sampleVisibleCount - 1}
                            />
                        ))
                    ) : recents.length === 0 ? (
                        <Text style={common.stateText}>{t('empty')}</Text>
                    ) : (
                        recents.slice(0, visibleCount).map((s, i) => (
                            <RecentSessionRow
                                key={s.id}
                                session={s}
                                rowHeight={rowHeight}
                                showDivider={i < visibleCount - 1}
                                onPress={() => openSession(s)}
                            />
                        ))
                    )}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

function StatTile({ label, value, unit, seconds }: { label: string; value: string; unit: string; seconds: number }) {
    const hasTime = seconds > 0;
    const isZero = value === '0.0';
    return (
        <View style={styles.tile}>
            <View style={[styles.tileRule, !hasTime && styles.tileRuleEmpty]} />
            <View style={styles.tileBody}>
                <Text style={styles.tileLabel}>{label}</Text>
                <View style={styles.tileValueRow}>
                    <Text style={[styles.tileValue, isZero && styles.tileValueEmpty]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
                    <Text style={styles.tileUnit}>{unit}</Text>
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    content: {},

    // Header
    header: {
        marginHorizontal: space.xl, paddingTop: 0, paddingBottom: space.md, marginBottom: space.md,
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end',
        borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    headerAccent: {
        position: 'absolute', left: 0, bottom: -1, width: 64, height: 1,
        backgroundColor: colors.orange,
    },
    eyebrow: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.orange, marginBottom: space.xs,
    },
    title: {
        fontFamily: displayFont.bold, fontSize: fs.xl, letterSpacing: -0.5,
        color: colors.text,
    },
    headerDate: {
        fontFamily: displayFont.regular, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.text2,
    },

    // Active session card
    activeCard: {
        marginHorizontal: space.xl, marginBottom: space.md,
        backgroundColor: colors.bg2, borderRadius: radius.md, overflow: 'hidden',
        borderWidth: 1, borderColor: colors.orange,
        shadowColor: colors.orange, shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 0 },
        elevation: 6,
    },
    activeRow: { flexDirection: 'row' },
    coverWrap: { alignSelf: 'stretch', aspectRatio: 264 / 362 },
    cover: { width: '100%', height: '100%' },
    activeMeta: { flex: 1, paddingHorizontal: space.md, paddingVertical: space.md, gap: space.xs },
    liveRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
    liveLabel: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs), color: colors.orange,
    },
    activeName: {
        fontFamily: displayFont.bold, fontSize: fs.lg, color: colors.text, lineHeight: 20,
    },
    timer: {
        fontFamily: displayFont.bold, fontSize: 28, color: colors.orange,
        marginTop: 2, fontVariant: ['tabular-nums'],
    },
    activeStartedAt: {
        fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.text2,
    },

    // Error banner
    errorBanner: {
        marginHorizontal: space.xl, marginBottom: space.md,
        borderLeftWidth: 2, borderLeftColor: colors.warn,
        paddingLeft: space.md, paddingVertical: space.xs,
        flexDirection: 'row', alignItems: 'center', gap: space.md,
    },
    errorTitle: { fontFamily: displayFont.bold, fontSize: fs.sm, color: colors.warn },
    errorSub: { fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.text2, marginTop: 2 },
    errorAction: {
        fontFamily: displayFont.bold, fontSize: fs.xs, color: colors.warn,
        letterSpacing: capsLetterSpacing(fs.xs), textTransform: 'uppercase',
    },
    staleWrap: { marginHorizontal: space.xl, marginBottom: space.md },

    // Stat tiles
    tilesRow: {
        flexDirection: 'row', gap: space.sm, paddingHorizontal: space.xl, marginBottom: space.lg,
    },
    tile: {
        flex: 1,
        backgroundColor: colors.bg2, borderRadius: radius.md,
        borderWidth: 1, borderColor: colors.border,
        overflow: 'hidden',
    },
    tileRule: {
        height: 3, backgroundColor: colors.orange,
    },
    tileRuleEmpty: {
        backgroundColor: colors.border,
    },
    tileBody: {
        paddingHorizontal: space.md, paddingVertical: space.md,
    },
    tileLabel: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.text2, marginBottom: space.xs,
    },
    tileValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.xs },
    tileValue: {
        flexShrink: 1, fontFamily: displayFont.bold, fontSize: 28, letterSpacing: -0.5,
        color: colors.orange, lineHeight: 32,
    },
    tileValueEmpty: {
        color: colors.text2,
    },
    tileUnit: {
        fontFamily: displayFont.regular, fontSize: fs.md, color: colors.text2,
    },

    // Section header
    sectionHeader: {
        flexDirection: 'row', alignItems: 'center', gap: space.sm,
        paddingHorizontal: space.xl, marginBottom: space.sm,
    },
    sectionLabel: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs), color: colors.text2,
    },
    sectionRule: { flex: 1, height: 1, backgroundColor: colors.border },

    // Recent sessions list region: row count and height derive from viewport minus list top
    listRegion: { paddingBottom: LIST_BOTTOM_PADDING },
});
