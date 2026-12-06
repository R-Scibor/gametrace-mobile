import { useEffect, useRef, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { getTrashedSessions, restoreSession, hardDeleteSession } from '../api/sessions';
import { TrashedSession } from '../types/api';
import { useSessionsStore } from '../store/sessionsStore';
import { useGamesStore } from '../store/gamesStore';
import Cover from '../components/Cover';
import ErrorBanner from '../components/ErrorBanner';
import { BottomSheet, sheetStyles } from '../components/BottomSheet';
import ConfirmSheet from '../components/ConfirmSheet';
import SaveErrorSheet from '../components/SaveErrorSheet';
import { apiErrorMessage } from '../utils/apiError';
import { sessionSaveError, type SaveError } from '../utils/conflict';
import { colors } from '../theme/colors';
import PressableScale from '../components/PressableScale';
import { bodyFont } from '../theme/fonts';
import { common, refreshColors } from '../theme/styles';
import { fs, space, radius } from '../theme/typography';
import ScreenHeader from '../components/ScreenHeader';
import i18n from '../i18n';
import { intlLocale } from '../i18n/resolve';

const PAGE_SIZE = 20;

const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString(intlLocale(i18n.language), { day: '2-digit', month: 'short', year: 'numeric' });

export default function TrashScreen() {
    const navigation = useNavigation();
    const { t } = useTranslation('trash');
    const [sessions, setSessions] = useState<TrashedSession[]>([]);
    const [loading, setLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const [menuSession, setMenuSession] = useState<TrashedSession | null>(null);
    const [confirmDelete, setConfirmDelete] = useState<TrashedSession | null>(null);
    const [busy, setBusy] = useState(false);
    const [saveError, setSaveError] = useState<SaveError | null>(null);
    const genRef = useRef(0);

    const purgeLabel = (iso?: string): string => {
        if (!iso) return '';
        const days = Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);
        if (Number.isNaN(days)) return '';
        if (days <= 0) return t('purge.soon');
        if (days === 1) return t('purge.tomorrow');
        return t('purge.inDays', { days });
    };

    const loadMore = async () => {
        if (loading || refreshing || !hasMore) return;
        const gen = genRef.current;
        setLoading(true);
        try {
            const page = await getTrashedSessions(sessions.length, PAGE_SIZE);
            if (gen !== genRef.current) return;
            setSessions(prev => [...prev, ...page]);
            if (page.length < PAGE_SIZE) setHasMore(false);
            setLoadError(false);
        } catch {
            if (gen !== genRef.current) return;
            setLoadError(true);
        } finally {
            if (gen === genRef.current) setLoading(false);
        }
    };

    useEffect(() => { loadMore(); }, []);

    const onRefresh = async () => {
        const gen = ++genRef.current;
        setLoading(false);
        setRefreshing(true);
        try {
            const page = await getTrashedSessions(0, PAGE_SIZE);
            if (gen !== genRef.current) return;
            setSessions(page);
            setHasMore(page.length === PAGE_SIZE);
            setLoadError(false);
        } catch {
            if (gen !== genRef.current) return;
            setLoadError(true);
        } finally {
            if (gen === genRef.current) setRefreshing(false);
        }
    };

    const doRestore = async (s: TrashedSession) => {
        if (busy) return;
        setBusy(true);
        try {
            await restoreSession(s.id);
            setSessions(prev => prev.filter(x => x.id !== s.id));
            useSessionsStore.getState().invalidate();
            useGamesStore.getState().invalidate();
        } catch (e) {
            setSaveError(sessionSaveError(e, t('errors.restore')));
        } finally {
            setBusy(false);
            setMenuSession(null);
        }
    };

    const doHardDelete = async (s: TrashedSession) => {
        if (busy) return;
        setBusy(true);
        try {
            await hardDeleteSession(s.id);
            setSessions(prev => prev.filter(x => x.id !== s.id));
        } catch (e) {
            setSaveError({ kind: 'message', message: apiErrorMessage(e, t('errors.delete')) });
        } finally {
            setBusy(false);
            setConfirmDelete(null);
        }
    };

    return (
        <SafeAreaView style={common.safe} edges={['top']}>
            <ScreenHeader title={t('title')} onBack={() => navigation.goBack()} backLabel={t('back')} />
            <Text style={styles.subtitle}>{t('subtitle')}</Text>

            {loadError && <View style={styles.errorWrap}><ErrorBanner onRetry={onRefresh} /></View>}

            <FlatList
                data={sessions}
                keyExtractor={(item) => item.id.toString()}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={!loading && !loadError ? <Text style={common.stateText}>{t('empty')}</Text> : null}
                renderItem={({ item }) => (
                    <PressableScale style={styles.row} onPress={() => setMenuSession(item)}>
                        <Cover
                            gameId={item.game_id}
                            fallbackUri={item.game.cover_image_url}
                            style={styles.cover}
                            placeholderChar={item.game.primary_name?.[0]}
                        />
                        <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={styles.name} numberOfLines={1}>{item.game.primary_name}</Text>
                            <Text style={styles.meta}>{t('sessionFrom', { date: fmtDate(item.start_time) })}</Text>
                        </View>
                        <Text style={styles.purge}>{purgeLabel(item.purges_at)}</Text>
                    </PressableScale>
                )}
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

            <BottomSheet
                visible={!!menuSession}
                onClose={() => setMenuSession(null)}
                title={menuSession?.game.primary_name ?? t('sessionFallback')}
            >
                <TouchableOpacity style={sheetStyles.row} activeOpacity={0.7} disabled={busy} onPress={() => menuSession && doRestore(menuSession)}>
                    <Text style={sheetStyles.rowText}>{t('menu.restore')}</Text>
                    <Text style={sheetStyles.rowDesc}>{t('menu.restoreDesc')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={sheetStyles.row}
                    activeOpacity={0.7}
                    disabled={busy}
                    onPress={() => { const s = menuSession; setMenuSession(null); setConfirmDelete(s); }}
                >
                    <Text style={[sheetStyles.rowText, sheetStyles.rowWarn]}>{t('menu.hardDelete')}</Text>
                    <Text style={sheetStyles.rowDesc}>{t('menu.hardDeleteDesc')}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[sheetStyles.row, sheetStyles.rowLast]} activeOpacity={0.7} onPress={() => setMenuSession(null)}>
                    <Text style={[sheetStyles.rowText, sheetStyles.rowMuted]}>{t('menu.cancel')}</Text>
                </TouchableOpacity>
            </BottomSheet>

            <ConfirmSheet
                visible={!!confirmDelete}
                title={t('confirm.title')}
                message={t('confirm.message')}
                confirmLabel={t('confirm.confirm')}
                destructive
                onConfirm={() => confirmDelete && doHardDelete(confirmDelete)}
                onCancel={() => setConfirmDelete(null)}
            />

            <SaveErrorSheet
                error={saveError}
                onDismiss={() => setSaveError(null)}
                onEdit={(session) => {
                    setSaveError(null);
                    navigation.navigate('EditSession', { sessionId: session.id, status: session.status });
                }}
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    subtitle: {
        fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.text2,
        marginHorizontal: space.xl, marginBottom: space.xs,
    },
    errorWrap: { marginHorizontal: space.xl, marginBottom: space.xs },
    listContent: { paddingHorizontal: space.xl, paddingBottom: space.md },

    row: {
        flexDirection: 'row', alignItems: 'center', gap: space.md,
        paddingVertical: space.md,
    },
    cover: { width: 36, height: 48, borderRadius: radius.sm, backgroundColor: colors.bg3 },
    name: { fontFamily: bodyFont.medium, fontSize: fs.md, color: colors.text },
    meta: { fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.text2, marginTop: 2 },
    purge: { fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.text2, textAlign: 'right' },

});
