import { useState, useEffect, useCallback } from 'react';
import { View, Text, Animated, FlatList, TouchableOpacity, StyleSheet, TextInput, RefreshControl, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect, useRoute, RouteProp, CompositeNavigationProp } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { getGames } from '../api/games';
import { Game, GameListResponse, GameSort, LibraryFilter, SortOrder } from '../types/api';
import { LibraryStackParamList, TabParamList, RootStackParamList } from '../navigation/types';
import { useGamesStore } from '../store/gamesStore';
import { common, refreshColors } from '../theme/styles';
import FadeChip from '../components/FadeChip';
import { GridSkeleton } from '../components/skeletons';
import PressableScale from '../components/PressableScale';
import { useFade } from '../hooks/useFade';
import { colors } from '../theme/colors';
import { displayFont, bodyFont } from '../theme/fonts';
import { fs, capsLetterSpacing, space, radius } from '../theme/typography';
import Cover from '../components/Cover';
import ErrorBanner from '../components/ErrorBanner';
import { useCachedFetch } from '../hooks/useCachedFetch';
import { useRetryOnReconnect } from '../hooks/useRetryOnReconnect';
import StaleBanner from '../components/StaleBanner';
import SamplePreviewBanner from '../components/SamplePreviewBanner';
import { CloseIcon, ReviewIcon, SortChevronIcon } from '../components/icons/UiIcons';
import { useEmptyAccountStore } from '../store/emptyAccountStore';
import { SAMPLE_GAMES } from '../utils/sampleData';
import { getDefaultSortOrder, LibraryTab, tabQuery, toggleOrder } from '../utils/librarySort';
import { formatGameMeta } from '../utils/libraryMeta';
import { pluralForm } from '../utils/plural';
import i18n from '../i18n';

const PAGE_SIZE = 20;
const EMPTY_PAGE: GameListResponse = { total: 0, items: [] };
const SORT_KEYS: GameSort[] = ['name', 'playtime', 'last_played'];
const GRID_PADDING = 14;
const CELL_MARGIN = 6;
const TARGET_CELL_WIDTH = 190; // desired outer cell width; column count derived from it

// Pure grid math: derive column count + cover size from the live window width so
// the grid tracks phone size / orientation instead of a stale module constant.
export function computeGrid(width: number) {
    const available = width - GRID_PADDING * 2;
    const columns = Math.max(2, Math.floor(available / TARGET_CELL_WIDTH));
    const cellOuter = available / columns;
    const cellWidth = cellOuter - CELL_MARGIN * 2;
    const cellHeight = Math.round(cellWidth * 362 / 264); // IGDB cover aspect
    return { columns, cellWidth, cellHeight };
}

type LibraryNavigationProp = CompositeNavigationProp<
    NativeStackNavigationProp<LibraryStackParamList, 'LibraryList'>,
    CompositeNavigationProp<
        BottomTabNavigationProp<TabParamList, 'Library'>,
        NativeStackNavigationProp<RootStackParamList>
    >
>;

export default function LibraryScreen() {
    const navigation = useNavigation<LibraryNavigationProp>();
    const route = useRoute<RouteProp<LibraryStackParamList, 'LibraryList'>>();
    const { t } = useTranslation('library');
    const { width } = useWindowDimensions();
    const grid = computeGrid(width);
    const [activeTab, setActiveTab] = useState<LibraryTab>('all');
    const [games, setGames] = useState<Game[]>([]);
    const [total, setTotal] = useState(0);
    const [refreshing, setRefreshing] = useState(false);
    const [query, setQuery] = useState('');
    const [debouncedQuery, setDebouncedQuery] = useState('');
    const [sort, setSort] = useState<GameSort>('name');
    const [order, setOrder] = useState<SortOrder | null>(null);
    const [filter, setFilter] = useState<LibraryFilter | null>(null);
    const [loadingMore, setLoadingMore] = useState(false);
    const [paginationError, setPaginationError] = useState(false);
    const isEmpty = useEmptyAccountStore((s) => s.isEmpty);
    const [sampleDismissed, setSampleDismissed] = useState(false);

    const gamesStale = useGamesStore((s) => s.stale);
    const markGamesFresh = useGamesStore((s) => s.markFresh);

    const effectiveOrder = order ?? getDefaultSortOrder(sort);
    const tabFilter = tabQuery(activeTab);
    const hasMore = games.length < total;

    // Debounce the search box before hitting the server
    useEffect(() => {
        const timer = setTimeout(() => setDebouncedQuery(query.trim()), 300);
        return () => clearTimeout(timer);
    }, [query]);

    // Every input that changes the response is in the key; user text is escaped
    // so a q containing "&"/"=" can't collide with another combination.
    const feature = `library:tab=${activeTab}&sort=${sort}&order=${order ?? ''}&q=${encodeURIComponent(debouncedQuery)}&filter=${filter ? encodeURIComponent(`${filter.type}:${filter.value}`) : ''}`;

    const {
        data: page0Data, isLoading: page0Loading, isStale: page0Stale,
        lastSyncTime: page0SyncTime, error: page0Error, refetch: refetchPage0,
    } = useCachedFetch<GameListResponse>(
        feature,
        () => getGames({
            skip: 0,
            limit: PAGE_SIZE,
            q: debouncedQuery || undefined,
            ...tabFilter,
            sort,
            ...(order != null ? { order } : {}),
            filter: filter ?? undefined,
        }),
        { initialData: EMPTY_PAGE, onSuccess: markGamesFresh },
    );

    // Page 0 lives in the cache hook; mirror it into the visible list. Any
    // successful page-0 refetch resets appended pages (old reloadNonce behavior).
    useEffect(() => {
        const page = page0Data ?? EMPTY_PAGE;
        setGames(page.items);
        setTotal(page.total);
    }, [page0Data]);

    // The store flag means "no COMPLETED session", which is not the same as "no
    // games" — an account can hold bot-created or unaccepted stubs. The local
    // emptiness check is what stops the preview covering those real cells.
    const preview = isEmpty === true
        && activeTab === 'all'
        && !debouncedQuery
        && filter == null
        && !page0Loading
        && games.length === 0
        && !sampleDismissed;

    // Refresh page 0 on focus if a game's accept/ignore state changed elsewhere.
    useFocusEffect(
        useCallback(() => {
            if (gamesStale) {
                refetchPage0();
            }
        }, [gamesStale, refetchPage0])
    );

    // Drill-down intake: apply an incoming facet once (forcing playtime sort), then
    // clear the route param so it doesn't re-apply on a later plain re-focus.
    // No cleanup here — see the separate reset effect below. (A cleanup here would
    // fire when setParams changes this callback's identity, wiping the filter we
    // just applied.)
    useFocusEffect(
        useCallback(() => {
            const incoming = route.params?.filter;
            if (incoming) {
                setFilter(incoming);
                setSort('playtime');
                setOrder(null);
                navigation.setParams({ filter: undefined });
            }
        }, [route.params?.filter, navigation])
    );

    // Ephemeral filter reset: stable deps → this callback's identity never changes,
    // so its cleanup runs only on a real blur/unmount, clearing the drill-down filter.
    // Sort is intentionally NOT reset here — a user-chosen (or drill-forced) sort
    // persists across leaving and returning to the Library.
    useFocusEffect(
        useCallback(() => () => {
            setFilter(null);
        }, [])
    );

    const handleSortPress = (key: GameSort) => {
        if (key === sort) {
            setOrder(toggleOrder(effectiveOrder));
        } else {
            setSort(key);
            setOrder(null);
        }
    };

    const loadMore = async () => {
        if (loadingMore || page0Loading || !hasMore) return;
        setLoadingMore(true);
        try {
            const res = await getGames({
                skip: games.length,
                limit: PAGE_SIZE,
                q: debouncedQuery || undefined,
                ...tabFilter,
                sort,
                ...(order != null ? { order } : {}),
                filter: filter ?? undefined,
            });
            setGames(prev => [...prev, ...res.items]);
            setTotal(res.total);
            setPaginationError(false);
        } catch {
            setPaginationError(true);
        }
        setLoadingMore(false);
    };

    const onRefresh = async () => {
        setRefreshing(true);
        await refetchPage0();
        setRefreshing(false);
    };

    const shownCount = preview ? SAMPLE_GAMES.length : total;
    const firstLoadError = !preview && !page0Loading && page0Error != null;
    useRetryOnReconnect({ enabled: firstLoadError, onRetry: refetchPage0 });
    const emptyMessage = debouncedQuery
        ? t('empty.noResults')
        : activeTab === 'review'
            ? t('empty.review')
            : activeTab === 'other'
                ? t('empty.other')
                : t('empty.default');

    return (
        <SafeAreaView style={styles.safe} edges={['top']}>
            {/* Header */}
            <View style={styles.header}>
                <View>
                    <Text style={styles.eyebrow}>GAMETRACE</Text>
                    <Text style={styles.title}>{t('title')}</Text>
                </View>
                <View style={styles.headerAccent} />
            </View>

            {/* Tabs */}
            <View style={styles.tabs}>
                <TabButton
                    label={t('tabs.mine')}
                    active={activeTab === 'all'}
                    onPress={() => setActiveTab('all')}
                />
                <TabButton
                    label={t('tabs.review')}
                    active={activeTab === 'review'}
                    onPress={() => setActiveTab('review')}
                />
                <TabButton
                    label={t('tabs.other')}
                    active={activeTab === 'other'}
                    onPress={() => setActiveTab('other')}
                />
            </View>

            {activeTab === 'review' && (
                <Text style={styles.reviewDescription}>{t('reviewDescription')}</Text>
            )}

            {/* Search */}
            <View style={styles.searchWrap}>
                <View style={styles.orangeBar} />
                <TextInput
                    style={styles.search}
                    placeholder={t('searchPlaceholder')}
                    placeholderTextColor={colors.text2}
                    value={query}
                    onChangeText={setQuery}
                    autoCapitalize="none"
                    autoCorrect={false}
                />
            </View>

            {filter && (
                <View style={styles.chipRow}>
                    <View style={styles.chip}>
                        <Text style={styles.chipText} numberOfLines={1}>
                            {t(`filter.${filter.type}`)}: {filter.value}
                        </Text>
                        <TouchableOpacity onPress={() => setFilter(null)} hitSlop={8} accessibilityLabel={t('filter.clearAria')}>
                            <CloseIcon size={14} color={colors.buttonTextOnOrange} />
                        </TouchableOpacity>
                    </View>
                </View>
            )}

            {/* Sort */}
            <View style={styles.sortRow}>
                {SORT_KEYS.map((key) => {
                    const active = sort === key;
                    const label = t(`sort.${key}`);
                    return (
                        <FadeChip
                            key={key}
                            style={styles.sortPill}
                            textStyle={styles.sortPillText}
                            active={active}
                            label={label}
                            onPress={() => handleSortPress(key)}
                            accessibilityLabel={active ? `${label} ${t(`order.${effectiveOrder}`)}` : label}
                            trailing={active ? (
                                <SortChevronIcon size={12} color={colors.orange} direction={effectiveOrder} />
                            ) : undefined}
                        />
                    );
                })}
            </View>

            <Text style={styles.countLine}>
                {t(`gameCount${pluralForm(i18n.language, shownCount)}`, { count: shownCount })}
            </Text>

            {!preview && page0Stale && page0SyncTime != null && (
                <View style={styles.errorWrap}>
                    <StaleBanner lastSyncTime={page0SyncTime} />
                </View>
            )}
            {!preview && (firstLoadError || paginationError) && (
                <View style={styles.errorWrap}>
                    <ErrorBanner onRetry={firstLoadError ? refetchPage0 : undefined} />
                </View>
            )}
            {preview && (
                <View style={styles.errorWrap}>
                    <SamplePreviewBanner
                        onDismiss={() => setSampleDismissed(true)}
                        onAddSession={() => navigation.navigate('Main', { screen: 'AddSession' })}
                    />
                </View>
            )}

            <FlatList
                data={preview ? SAMPLE_GAMES : games}
                key={grid.columns}
                keyExtractor={(item) => item.id.toString()}
                numColumns={grid.columns}
                contentContainerStyle={styles.gridContent}
                columnWrapperStyle={styles.gridRow}
                ListEmptyComponent={
                    page0Loading ? (
                        <GridSkeleton columns={grid.columns} cellWidth={grid.cellWidth} cellHeight={grid.cellHeight} />
                    ) : firstLoadError ? null : (
                        <Text style={common.stateText}>{emptyMessage}</Text>
                    )
                }
                renderItem={({ item }) => {
                    const needsReview = item.enrichment_status === 'NEEDS_REVIEW' && item.is_accepted !== true && !item.is_ignored;
                    const { playtime, lastPlayed } = formatGameMeta(item);
                    return (
                        <PressableScale
                            disabled={preview}
                            style={[styles.cell, item.is_ignored && styles.cellIgnored]}
                            onPress={() => navigation.navigate('GameDetail', {
                                gameId: item.id,
                                gameName: item.primary_name,
                                coverImageUrl: item.cover_image_url,
                                enrichmentStatus: item.enrichment_status,
                                isAccepted: item.is_accepted,
                                isIgnored: item.is_ignored,
                            })}
                        >
                            <View style={[styles.coverWrap, { width: grid.cellWidth, height: grid.cellHeight }]}>
                                <Cover
                                    gameId={item.id}
                                    fallbackUri={item.cover_image_url}
                                    style={[styles.cover, { width: grid.cellWidth, height: grid.cellHeight }]}
                                    placeholderChar={item.primary_name[0]}
                                />
                                {needsReview && (
                                    <View style={styles.reviewBadge} accessibilityLabel={t('card.needsReviewAria')}>
                                        <ReviewIcon size={14} color={colors.warn} />
                                    </View>
                                )}
                                {item.is_ignored && (
                                    <View style={styles.ignoredBadge}>
                                        <Text style={styles.ignoredBadgeText}>{t('hidden')}</Text>
                                    </View>
                                )}
                            </View>
                            <Text style={[styles.cellName, { width: grid.cellWidth }]} numberOfLines={1}>
                                {item.primary_name}
                            </Text>
                            <View style={[styles.cellMetaRow, { width: grid.cellWidth }]}>
                                <Text style={styles.cellMetaText}>{playtime}</Text>
                                {lastPlayed != null && (
                                    <Text style={styles.cellMetaText}>{lastPlayed}</Text>
                                )}
                            </View>
                        </PressableScale>
                    );
                }}
                onEndReached={loadMore}
                onEndReachedThreshold={0.5}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        {...refreshColors}
                    />
                }
            />
        </SafeAreaView>
    );
}

function TabButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
    const progress = useFade(active);
    const inactiveOpacity = progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
    return (
        <TouchableOpacity style={styles.tab} onPress={onPress} activeOpacity={0.7} accessibilityState={{ selected: active }}>
            <View>
                <Animated.Text style={[styles.tabLabel, { opacity: inactiveOpacity }]}>{label}</Animated.Text>
                <Animated.Text
                    importantForAccessibility="no-hide-descendants"
                    accessibilityElementsHidden
                    style={[styles.tabLabel, styles.tabLabelActive, styles.tabLabelOverlay, { opacity: progress }]}
                >
                    {label}
                </Animated.Text>
            </View>
            <Animated.View style={[styles.tabRule, styles.tabRuleActive, { opacity: progress }]} />
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },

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
        fontFamily: displayFont.bold, fontSize: fs.xl, letterSpacing: -0.5, color: colors.text,
    },

    // Tabs
    tabs: {
        flexDirection: 'row',
        paddingHorizontal: space.xl,
        gap: space.xl,
        borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    tab: { flex: 1, paddingVertical: 10, alignItems: 'center' },
    tabLabel: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs), color: colors.text2,
    },
    tabLabelActive: { color: colors.orange },
    tabLabelOverlay: { position: 'absolute', left: 0, right: 0, top: 0, textAlign: 'center' },
    tabRule: {
        position: 'absolute', left: 0, right: 0, bottom: -1,
        height: 2,
    },
    tabRuleActive: { backgroundColor: colors.orange },
    reviewDescription: {
        marginHorizontal: space.xl, marginTop: space.md,
        fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.text2,
    },

    // Search
    searchWrap: {
        flexDirection: 'row',
        marginHorizontal: space.xl, marginTop: space.md, marginBottom: space.sm,
        backgroundColor: colors.bg3,
        borderWidth: 1, borderColor: colors.borderBright,
        borderRadius: radius.sm, overflow: 'hidden',
    },
    orangeBar: { width: 2, backgroundColor: colors.orange },
    search: {
        flex: 1, paddingHorizontal: space.md, paddingVertical: 10,
        fontFamily: bodyFont.regular, fontSize: fs.md, color: colors.text,
    },

    // Sort
    sortRow: {
        flexDirection: 'row', flexWrap: 'wrap', gap: space.sm,
        marginHorizontal: space.xl, marginBottom: space.sm,
    },
    sortPill: {
        flexDirection: 'row', alignItems: 'center', gap: space.xs,
        backgroundColor: 'transparent',
        borderWidth: 1, borderColor: colors.borderBright,
        borderRadius: radius.md,
        paddingHorizontal: space.md, paddingVertical: 8,
    },
    sortPillText: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs), color: colors.text2,
    },
    countLine: {
        marginHorizontal: space.xl, marginBottom: space.sm,
        fontFamily: displayFont.regular, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs), color: colors.text2,
    },

    // Filter chip
    chipRow: { flexDirection: 'row', marginHorizontal: space.xl, marginBottom: space.sm },
    chip: {
        flexDirection: 'row', alignItems: 'center', gap: space.sm,
        alignSelf: 'flex-start', maxWidth: '100%',
        backgroundColor: colors.orange,
        borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 6,
    },
    chipText: {
        flexShrink: 1,
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.buttonTextOnOrange,
    },

    // Grid
    gridContent: { paddingHorizontal: GRID_PADDING, paddingTop: space.xs, paddingBottom: 24 },
    gridRow: { justifyContent: 'flex-start' },
    cell: {
        marginHorizontal: CELL_MARGIN,
        marginVertical: 10,
    },
    cellIgnored: { opacity: 0.6 },
    coverWrap: { position: 'relative' },
    cover: { borderRadius: radius.md, backgroundColor: colors.bg3, overflow: 'hidden' },
    reviewBadge: {
        position: 'absolute', top: 6, right: 6,
        width: 24, height: 24, borderRadius: 12,
        backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.warn,
        alignItems: 'center', justifyContent: 'center',
    },
    ignoredBadge: {
        position: 'absolute', top: 6, left: 6,
        backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border,
        borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2,
    },
    ignoredBadgeText: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs), color: colors.text2,
    },
    cellName: {
        marginTop: 8, fontSize: fs.sm,
        fontFamily: bodyFont.medium, color: colors.text, textAlign: 'left',
    },
    cellMetaRow: {
        marginTop: 2, flexDirection: 'row',
        justifyContent: 'space-between', alignItems: 'center',
    },
    cellMetaText: {
        fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.text2,
    },


    errorWrap: { marginHorizontal: space.xl, marginTop: space.xs, marginBottom: space.xs },
});
