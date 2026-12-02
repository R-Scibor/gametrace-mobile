import { useEffect, useState, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl, BackHandler } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute, useNavigation, RouteProp, useFocusEffect, CompositeNavigationProp } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { LibraryStackParamList, TabParamList, RootStackParamList } from '../navigation/types';
import { leaveGameDetail } from '../navigation/gameDetailNav';
import * as ImagePicker from 'expo-image-picker';
import { getGameSessions, updateGamePreference } from '../api/games';
import { Session, SessionStatus } from '../types/api';
import { useGamesStore } from '../store/gamesStore';
import { useSessionsStore } from '../store/sessionsStore';
import { useGameStats } from '../hooks/useGameStats';
import { BottomSheet, sheetStyles } from '../components/BottomSheet';
import { formatDuration } from '../utils/duration';
import { colors } from '../theme/colors';
import { bodyFont, displayFont } from '../theme/fonts';
import { common, refreshColors } from '../theme/styles';
import { fs, capsLetterSpacing, space, radius } from '../theme/typography';
import Cover from '../components/Cover';
import PressableScale from '../components/PressableScale';
import CoverBackdrop from '../components/CoverBackdrop';
import ErrorBanner from '../components/ErrorBanner';
import AlertSheet from '../components/AlertSheet';
import MergeCandidateSheet from '../components/MergeCandidateSheet';
import { ChevronLeftIcon, MoreIcon, ReviewIcon } from '../components/icons/UiIcons';
import { useLocalCoversStore } from '../store/localCoversStore';
import { useCachedFetch } from '../hooks/useCachedFetch';
import StaleBanner from '../components/StaleBanner';
import i18n from '../i18n';
import { intlLocale } from '../i18n/resolve';

const COVER_WIDTH = 120;
const COVER_HEIGHT = Math.round((COVER_WIDTH * 362) / 264);
const PAGE_SIZE = 20;
const EMPTY_SESSIONS: Session[] = [];

const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleString(intlLocale(i18n.language), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
};

const formatShortDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString(intlLocale(i18n.language), { day: '2-digit', month: 'short' });
};

// Request a higher-res IGDB rendition (upscaled on retina). Steam (library_600x900)
// and local covers have no size token and are left untouched.
const upgradeIgdbCover = (url: string | null): string | null =>
    url && url.includes('igdb.com') ? url.replace(/\/t_[a-z0-9_]+\//, '/t_1080p/') : url;

type GameDetailNavigationProp = CompositeNavigationProp<
    NativeStackNavigationProp<LibraryStackParamList, 'GameDetail'>,
    CompositeNavigationProp<
        BottomTabNavigationProp<TabParamList, 'Library'>,
        NativeStackNavigationProp<RootStackParamList>
    >
>;

export default function GameDetailScreen() {
    const route = useRoute<RouteProp<LibraryStackParamList, 'GameDetail'>>();
    const navigation = useNavigation<GameDetailNavigationProp>();
    const { t } = useTranslation('gameDetail');
    const { gameId, gameName, coverImageUrl, enrichmentStatus, isAccepted: initialAccepted, isIgnored: initialIgnored, fromTab } = route.params;
    const backLabel = fromTab === 'Dashboard' ? t('backDashboard') : fromTab === 'Stats' ? t('backStats') : t('back');

    const statusLabel = (status: SessionStatus): string | null => {
        if (status === 'ONGOING') return t('status.ongoing');
        if (status === 'ERROR') return t('status.error');
        return null;
    };

    const [sessions, setSessions] = useState<Session[]>([]);
    const [loadingMore, setLoadingMore] = useState(false);
    const [paginationError, setPaginationError] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

    const [isIgnored, setIsIgnored] = useState(initialIgnored ?? false);
    const [isAccepted, setIsAccepted] = useState<boolean | null>(initialAccepted ?? null);
    const [gameMenu, setGameMenu] = useState(false);
    const [dupSheet, setDupSheet] = useState(false);
    const [prefBusy, setPrefBusy] = useState(false);
    const [alert, setAlert] = useState<{ title: string; message: string } | null>(null);
    const invalidateGames = useGamesStore((s) => s.invalidate);
    const sessionsStale = useSessionsStore((s) => s.stale);
    const markSessionsFresh = useSessionsStore((s) => s.markFresh);

    const {
        data: sessionsPage, isLoading: sessionsLoading, isStale: sessionsIsStale,
        lastSyncTime: sessionsSyncTime, error: sessionsError, refetch: refetchSessions,
    } = useCachedFetch<Session[]>(
        `game-sessions-${gameId}`,
        () => getGameSessions(gameId, 0, PAGE_SIZE),
        { initialData: EMPTY_SESSIONS, onSuccess: markSessionsFresh, enabled: gameId != null },
    );

    // Page 0 lives in the cache hook; mirror it into the visible list. Any
    // successful page-0 refetch resets appended pages (same as the old reload()).
    useEffect(() => {
        const page = sessionsPage ?? EMPTY_SESSIONS;
        setSessions(page);
        setHasMore(page.length === PAGE_SIZE);
    }, [sessionsPage]);

    const canAccept = enrichmentStatus === 'NEEDS_REVIEW' && isAccepted !== true;

    const applyPref = async (
        pref: { is_ignored?: boolean; is_accepted?: boolean },
        apply: () => void,
    ) => {
        if (prefBusy) return;
        setPrefBusy(true);
        try {
            await updateGamePreference(gameId, pref);
            apply();
            invalidateGames();
            setGameMenu(false);
        } catch {
            setAlert({ title: t('alerts.errorTitle'), message: t('alerts.prefSaveFailed') });
        } finally {
            setPrefBusy(false);
        }
    };

    const handleAccept = () => applyPref({ is_ignored: false, is_accepted: true }, () => {
        setIsAccepted(true);
        setIsIgnored(false);
    });
    const handleIgnore = () => applyPref({ is_ignored: true }, () => setIsIgnored(true));
    const handleRestore = () => applyPref({ is_ignored: false }, () => setIsIgnored(false));

    const loadMore = async () => {
        if (loadingMore || sessionsLoading || !hasMore) return;
        setLoadingMore(true);
        try {
            const page = await getGameSessions(gameId, sessions.length, PAGE_SIZE);
            setSessions(prev => [...prev, ...page]);
            if (page.length < PAGE_SIZE) setHasMore(false);
            setPaginationError(false);
        } catch {
            setPaginationError(true);
        }
        setLoadingMore(false);
    };

    const {
        data: stats, isStale: statsIsStale, lastSyncTime: statsSyncTime, refresh: refreshStats,
    } = useGameStats(gameId);
    const totalSeconds = stats?.total_seconds ?? 0;
    const sessionCount = stats?.session_count ?? 0;
    const avgSeconds = sessionCount ? Math.round(totalSeconds / sessionCount) : 0;
    const cover = upgradeIgdbCover(sessions[0]?.game?.cover_image_url ?? coverImageUrl ?? null);

    // Reload page 0 of sessions + stats together
    const reload = useCallback(async () => {
        await Promise.all([refetchSessions(), refreshStats()]);
    }, [refetchSessions, refreshStats]);

    const onRefresh = async () => {
        setRefreshing(true);
        await reload();
        setRefreshing(false);
    };

    // Refetch when returning after a session was edited/discarded elsewhere.
    // Fresh is marked on network success; a failed reload retries next focus.
    useFocusEffect(
        useCallback(() => {
            if (sessionsStale) {
                reload();
            }
        }, [sessionsStale, reload])
    );

    useFocusEffect(
        useCallback(() => {
            const sub = BackHandler.addEventListener('hardwareBackPress', () =>
                leaveGameDetail(navigation, fromTab),
            );
            return () => sub.remove();
        }, [navigation, fromTab])
    );

    const localCover = useLocalCoversStore((s) => s.covers[gameId]);
    const setLocalCover = useLocalCoversStore((s) => s.setCover);
    const clearLocalCover = useLocalCoversStore((s) => s.clearCover);

    const pickPhoto = async () => {
        try {
            const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (!perm.granted) {
                setAlert({ title: t('alerts.noPermissionTitle'), message: t('alerts.noPermissionMessage') });
                return;
            }
            const result = await ImagePicker.launchImageLibraryAsync({
                quality: 0.7,
                allowsEditing: true,
                aspect: [264, 362],
            });
            if (result.canceled || !result.assets?.[0]) return;
            await setLocalCover(gameId, result.assets[0].uri);
        } catch {
            setAlert({ title: t('alerts.errorTitle'), message: t('alerts.photoSaveFailed') });
        }
    };

    const handleChangeCover = () => {
        setGameMenu(false);
        pickPhoto();
    };

    const handleRestoreCover = () => {
        setGameMenu(false);
        clearLocalCover(gameId);
    };

    const staleSyncTimes = [
        sessionsIsStale ? sessionsSyncTime : null,
        statsIsStale ? statsSyncTime : null,
    ].filter((t): t is number => t != null);

    const resolvedGameName = sessions[0]?.game?.primary_name?.trim() || gameName?.trim() || '';
    const displayTitle = resolvedGameName || '-';
    const heroEyebrow = stats?.last_played
        ? t('eyebrow.lastPlayed', { when: formatShortDate(stats.last_played) })
        : t('eyebrow.inLibrary');

    const header = (
        <View style={styles.headerWrap}>
            <CoverBackdrop gameId={gameId} fallbackUri={cover} bleed={space.xl} />
            <View style={[common.headerTop, styles.headerTopRow]}>
                <TouchableOpacity style={styles.backButton} onPress={() => leaveGameDetail(navigation, fromTab)} hitSlop={12}>
                    <ChevronLeftIcon size={14} color={colors.text2} />
                    <Text style={common.back}>{backLabel}</Text>
                </TouchableOpacity>
                <Text style={[common.eyebrow, styles.headerEyebrow]}>GAMETRACE</Text>
            </View>

            <View style={styles.heroRow}>
                <View style={styles.coverFrame}>
                    <Cover
                        gameId={gameId}
                        fallbackUri={cover}
                        style={styles.cover}
                        placeholderStyle={styles.coverPlaceholder}
                        placeholderTextStyle={styles.placeholderText}
                        placeholderChar={resolvedGameName[0]}
                    />
                </View>

                <View style={styles.heroInfo}>
                    <Text style={styles.heroEyebrow}>{heroEyebrow}</Text>
                    <Text style={styles.gameTitle} numberOfLines={3}>{displayTitle}</Text>
                    {(canAccept || isAccepted === true || isIgnored) && (
                        <View style={styles.tagsRow}>
                            {canAccept && (
                                <View style={[styles.tag, styles.tagReview]}>
                                    <ReviewIcon size={12} color={colors.warn} />
                                    <Text style={[styles.tagText, styles.tagTextReview]}>{t('needsReview')}</Text>
                                </View>
                            )}
                            {isAccepted === true && (
                                <View style={[styles.tag, styles.tagAccepted]}>
                                    <Text style={[styles.tagText, styles.tagTextAccepted]}>{t('accepted')}</Text>
                                </View>
                            )}
                            {isIgnored && (
                                <View style={[styles.tag, styles.tagIgnored]}>
                                    <Text style={[styles.tagText, styles.tagTextIgnored]}>{t('ignored')}</Text>
                                </View>
                            )}
                        </View>
                    )}
                </View>

                <TouchableOpacity
                    style={styles.menuButton}
                    onPress={() => setGameMenu(true)}
                    hitSlop={12}
                    accessibilityLabel={t('menu.title')}
                >
                    <MoreIcon size={22} color={colors.text} />
                </TouchableOpacity>
            </View>

            <View style={styles.statsRow}>
                <View style={styles.statCell}>
                    <Text style={styles.statValue}>{sessionCount}</Text>
                    <Text style={styles.statLabel}>{t('stats.sessions')}</Text>
                </View>
                <View style={styles.statCellMid}>
                    <Text style={styles.statValue}>{formatDuration(totalSeconds)}</Text>
                    <Text style={styles.statLabel}>{t('stats.total')}</Text>
                </View>
                <View style={styles.statCell}>
                    <Text style={styles.statValue}>{formatDuration(avgSeconds)}</Text>
                    <Text style={styles.statLabel}>{t('stats.average')}</Text>
                </View>
            </View>

            <Text style={[common.label, styles.historyLabel]}>{t('history')}</Text>
            {staleSyncTimes.length > 0 && (
                <StaleBanner lastSyncTime={Math.min(...staleSyncTimes)} style={styles.errorWrap} />
            )}
            {(sessionsError != null || paginationError) && (
                <ErrorBanner message={t('sessionsLoadError')} style={styles.errorWrap} />
            )}
        </View>
    );

    return (
        <SafeAreaView style={common.safe} edges={['top']}>
            <FlatList
                data={sessions}
                keyExtractor={(item) => item.id.toString()}
                ListHeaderComponent={header}
                contentContainerStyle={styles.listContent}
                onEndReached={loadMore}
                onEndReachedThreshold={0.5}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        {...refreshColors}
                    />
                }
                renderItem={({ item }) => {
                    const label = statusLabel(item.status);
                    const duration = formatDuration(item.duration_seconds);
                    return (
                        <PressableScale
                            style={styles.sessionRow}
                            onPress={() => navigation.navigate('EditSession', { sessionId: item.id, status: item.status })}
                        >
                            <View style={styles.sessionTop}>
                                <Text style={styles.sessionDate}>{formatDate(item.start_time)}</Text>
                                <Text style={[
                                    styles.sessionDuration,
                                    item.status === 'ERROR' && styles.sessionDurationError,
                                ]}>
                                    {duration}
                                </Text>
                            </View>
                            {label && (
                                <Text style={[
                                    styles.sessionStatus,
                                    item.status === 'ERROR' && styles.sessionStatusError,
                                ]}>
                                    {label}
                                </Text>
                            )}
                            {item.notes && <Text style={styles.sessionNotes} numberOfLines={2}>{item.notes}</Text>}
                        </PressableScale>
                    );
                }}
            />

            <BottomSheet visible={gameMenu} onClose={() => setGameMenu(false)} title={t('menu.title')}>
                {canAccept && (
                    <TouchableOpacity style={sheetStyles.row} onPress={handleAccept} activeOpacity={0.7} disabled={prefBusy}>
                        <Text style={sheetStyles.rowText}>{t('menu.accept')}</Text>
                        <Text style={sheetStyles.rowDesc}>{t('menu.acceptDesc')}</Text>
                    </TouchableOpacity>
                )}
                {isIgnored ? (
                    <TouchableOpacity style={sheetStyles.row} onPress={handleRestore} activeOpacity={0.7} disabled={prefBusy}>
                        <Text style={sheetStyles.rowText}>{t('menu.restore')}</Text>
                        <Text style={sheetStyles.rowDesc}>{t('menu.restoreDesc')}</Text>
                    </TouchableOpacity>
                ) : (
                    <TouchableOpacity style={sheetStyles.row} onPress={handleIgnore} activeOpacity={0.7} disabled={prefBusy}>
                        <Text style={[sheetStyles.rowText, sheetStyles.rowWarn]}>{t('menu.ignore')}</Text>
                        <Text style={sheetStyles.rowDesc}>{t('menu.ignoreDesc')}</Text>
                    </TouchableOpacity>
                )}
                <TouchableOpacity style={sheetStyles.row} onPress={handleChangeCover} activeOpacity={0.7}>
                    <Text style={sheetStyles.rowText}>{t('menu.changeCover')}</Text>
                    <Text style={sheetStyles.rowDesc}>{t('menu.changeCoverDesc')}</Text>
                </TouchableOpacity>
                {localCover && (
                    <TouchableOpacity style={sheetStyles.row} onPress={handleRestoreCover} activeOpacity={0.7}>
                        <Text style={sheetStyles.rowText}>{cover ? t('menu.restoreCover') : t('menu.removeCover')}</Text>
                        <Text style={sheetStyles.rowDesc}>{cover ? t('menu.restoreCoverDesc') : t('menu.removeCoverDesc')}</Text>
                    </TouchableOpacity>
                )}
                <TouchableOpacity
                    style={sheetStyles.row}
                    onPress={() => {
                        setGameMenu(false);
                        setDupSheet(true);
                    }}
                    activeOpacity={0.7}
                >
                    <Text style={sheetStyles.rowText}>{t('menu.reportDuplicate')}</Text>
                    <Text style={sheetStyles.rowDesc}>{t('menu.reportDuplicateDesc')}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[sheetStyles.row, sheetStyles.rowLast]} onPress={() => setGameMenu(false)} activeOpacity={0.7}>
                    <Text style={[sheetStyles.rowText, sheetStyles.rowMuted]}>{t('menu.cancel')}</Text>
                </TouchableOpacity>
            </BottomSheet>

            <MergeCandidateSheet
                visible={dupSheet}
                onClose={() => setDupSheet(false)}
                source={{ id: gameId, name: displayTitle }}
            />

            <AlertSheet
                visible={alert != null}
                title={alert?.title}
                message={alert?.message}
                onDismiss={() => setAlert(null)}
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    listContent: { paddingBottom: 40 },
    headerWrap: { paddingHorizontal: space.xl, paddingTop: 0 },

    headerTopRow: { justifyContent: 'space-between', alignItems: 'center' },
    backButton: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
    headerEyebrow: { marginBottom: 0 },

    heroRow: {
        flexDirection: 'row', alignItems: 'flex-start', gap: space.lg,
        marginTop: space.lg, marginBottom: space.lg, position: 'relative',
    },
    coverFrame: { width: COVER_WIDTH, height: COVER_HEIGHT },
    cover: {
        width: COVER_WIDTH, height: COVER_HEIGHT,
        borderRadius: radius.md, backgroundColor: colors.bg3, overflow: 'hidden',
    },
    coverPlaceholder: { alignItems: 'center', justifyContent: 'center' },
    placeholderText: { fontFamily: displayFont.bold, fontSize: 40, color: colors.text3 },

    heroInfo: { flex: 1, minWidth: 0, gap: space.sm, paddingRight: 40 },
    heroEyebrow: { fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.text2 },
    gameTitle: {
        fontFamily: displayFont.bold, fontSize: fs.xl, letterSpacing: -0.5,
        color: colors.text, textAlign: 'left',
    },

    menuButton: {
        position: 'absolute', top: 0, right: 0,
        width: 40, height: 40,
        alignItems: 'center', justifyContent: 'center',
    },

    tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
    tag: {
        flexDirection: 'row', alignItems: 'center', gap: space.xs,
        borderWidth: 1, borderRadius: radius.sm,
        paddingHorizontal: space.sm, paddingVertical: space.xs,
    },
    tagText: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
    },
    tagReview: { borderColor: colors.warn },
    tagTextReview: { color: colors.warn },
    tagAccepted: { borderColor: colors.orange },
    tagTextAccepted: { color: colors.orange },
    tagIgnored: { borderColor: colors.border },
    tagTextIgnored: { color: colors.text2 },

    statsRow: {
        flexDirection: 'row',
        borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border, paddingVertical: 14,
    },
    statCell: { flex: 1, alignItems: 'center' },
    statCellMid: {
        flex: 1, alignItems: 'center',
        borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
    },
    statValue: { fontFamily: displayFont.bold, fontSize: fs.xl, color: colors.text },
    statLabel: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.text2, marginTop: space.xs,
    },

    historyLabel: { marginTop: 24, marginBottom: space.xs },
    errorWrap: { marginTop: space.sm },

    sessionRow: {
        paddingHorizontal: space.xl, paddingVertical: 14,
        borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
    },
    sessionTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
    sessionDate: { fontFamily: bodyFont.medium, fontSize: fs.md, color: colors.text },
    sessionDuration: { fontFamily: displayFont.bold, fontSize: fs.md, color: colors.orange },
    sessionDurationError: { color: colors.warn },
    sessionStatus: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.orange, marginTop: space.xs,
    },
    sessionStatusError: { color: colors.warn },
    sessionNotes: { fontFamily: bodyFont.regular, fontSize: fs.sm, color: colors.text2, marginTop: 6 },
});
