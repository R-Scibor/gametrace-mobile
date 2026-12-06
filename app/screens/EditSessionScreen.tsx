import { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { RootStackParamList } from '../navigation/types';
import DateTimeField from '../components/DateTimeField';
import Cover from '../components/Cover';
import ConfirmSheet from '../components/ConfirmSheet';
import SaveErrorSheet from '../components/SaveErrorSheet';
import ScreenHeader from '../components/ScreenHeader';
import { formatDuration } from '../utils/duration';
import { formatFieldDateTime } from '../utils/dateFormat';
import { apiErrorMessage } from '../utils/apiError';
import { sessionSaveError, type SaveError } from '../utils/conflict';
import { boundsI18nKey, emptyEndSeed, sessionBounds, toApiInstant } from '../utils/sessionBounds';
import { getSession, patchSession, deleteSession } from '../api/sessions';
import { Session } from '../types/api';
import { useGamesStore } from '../store/gamesStore';
import { useSessionsStore } from '../store/sessionsStore';
import { colors } from '../theme/colors';
import { displayFont, bodyFont } from '../theme/fonts';
import { common } from '../theme/styles';
import { fs, capsLetterSpacing, radius, space } from '../theme/typography';
import ErrorBanner from '../components/ErrorBanner';
import i18n from '../i18n';

export default function EditSessionScreen() {
    const route = useRoute<RouteProp<RootStackParamList, 'EditSession'>>();
    const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList, 'EditSession'>>();
    const { sessionId, status } = route.params;
    const { t } = useTranslation('sessions');

    const [session, setSession] = useState<Session | null>(null);
    const [endTime, setEndTime] = useState<Date | null>(null);
    const [notes, setNotes] = useState('');
    const [loading, setLoading] = useState(false);
    const [loadError, setLoadError] = useState(false);
    const [confirmVisible, setConfirmVisible] = useState(false);
    const [discardVisible, setDiscardVisible] = useState(false);
    const [saveError, setSaveError] = useState<SaveError | null>(null);

    const loadSession = useCallback(async () => {
        if (status === 'ONGOING') return;
        setLoadError(false);
        try {
            const s = await getSession(sessionId);
            setSession(s);
            if (s.end_time) setEndTime(new Date(s.end_time));
            if (s.notes) setNotes(s.notes);
        } catch {
            setLoadError(true);
        }
    }, [sessionId, status]);

    useEffect(() => {
        void loadSession();
    }, [loadSession]);

    if (status === 'ONGOING') {
        return (
            <SafeAreaView style={common.safe} edges={['top']}>
                <ScreenHeader title={t('editTitle')} onBack={() => navigation.goBack()} backLabel={t('back')} />
                <View style={styles.center}>
                    <Text style={styles.blockedText}>{t('blockedOngoing')}</Text>
                </View>
            </SafeAreaView>
        );
    }

    const doSave = async () => {
        if (loading || !session || !endTime) return;
        const code = sessionBounds(new Date(session.start_time), endTime, { create: false });
        if (code) {
            setSaveError({ kind: 'message', message: t(boundsI18nKey(code)) });
            return;
        }
        setLoading(true);
        try {
            await patchSession(sessionId, {
                end_time: toApiInstant(endTime),
                notes: notes.trim(),
            });
            useSessionsStore.getState().invalidate();
            useGamesStore.getState().invalidate();
            navigation.goBack();
        } catch (e: any) {
            if (__DEV__) console.log('[patchSession] save failed', e?.response?.status, e?.response?.data, e?.message);
            setSaveError(sessionSaveError(e, t('errors.saveFailed')));
        }
        setLoading(false);
    };

    const handleSave = () => {
        if (session?.source === 'BOT') {
            setConfirmVisible(true);
            return;
        }
        doSave();
    };

    const doDiscard = async () => {
        if (loading) return;
        setLoading(true);
        try {
            await deleteSession(sessionId);
            useSessionsStore.getState().invalidate();
            useGamesStore.getState().invalidate();
            navigation.goBack();
        } catch (e: any) {
            if (__DEV__) console.log('[discard] DELETE failed', e?.response?.status, JSON.stringify(e?.response?.data), e?.message);
            setSaveError({ kind: 'message', message: apiErrorMessage(e, t('errors.discardFailed')) });
        }
        setLoading(false);
    };

    const startDate = session ? new Date(session.start_time) : null;
    const bounds = startDate && endTime ? sessionBounds(startDate, endTime, { create: false }) : null;
    const closeOrDiscard = startDate != null && endTime == null && emptyEndSeed(startDate) != null;
    const rawDuration = session && endTime
        ? Math.round((endTime.getTime() - new Date(session.start_time).getTime()) / 1000)
        : null;
    const durationValid = rawDuration != null && rawDuration >= 0;
    const saveDisabled = loading || bounds != null || !endTime;

    return (
        <SafeAreaView style={common.safe} edges={['top']}>
            <ScreenHeader title={t('editTitle')} onBack={() => navigation.goBack()} backLabel={t('back')} />
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

                {loadError && <ErrorBanner message={t('errors.sessionLoad')} onRetry={loadSession} style={styles.errorWrap} />}

                {/* Session context */}
                {session && (
                    <View style={styles.contextCard}>
                        <View style={styles.gameRow}>
                            <Cover
                                gameId={session.game_id}
                                fallbackUri={session.game.cover_image_url}
                                style={styles.cover}
                                placeholderChar={session.game.primary_name?.[0]}
                            />
                            <View style={{ flex: 1, minWidth: 0 }}>
                                <Text style={styles.gameName} numberOfLines={2}>{session.game.primary_name}</Text>
                                <View style={styles.badgeRow}>
                                    <Text style={styles.sourceText}>
                                        {session.source === 'BOT' ? t('sourceBot') : t('sourceManual')}
                                    </Text>
                                    {session.status === 'ERROR' && <Text style={styles.errorBadge}>{t('errorBadge')}</Text>}
                                </View>
                            </View>
                        </View>
                        <View style={styles.metaRow}>
                            <View style={styles.metaCell}>
                                <Text style={styles.metaLabel}>{t('startLabel')}</Text>
                                <Text style={styles.metaValue}>{formatFieldDateTime(new Date(session.start_time), i18n.language)}</Text>
                            </View>
                            <View style={styles.metaCell}>
                                <Text style={styles.metaLabel}>{t('durationLabel')}</Text>
                                <Text style={[styles.metaValue, styles.metaDuration]}>
                                    {durationValid ? formatDuration(rawDuration) : '-'}
                                </Text>
                            </View>
                        </View>
                    </View>
                )}

                {/* End time */}
                <Text style={common.label}>{t('endLabel')}</Text>
                <DateTimeField
                    value={endTime}
                    onChange={setEndTime}
                    emptySeed={startDate ? emptyEndSeed(startDate) : null}
                />
                {bounds && (
                    <Text style={styles.warnText}>{t(boundsI18nKey(bounds))}</Text>
                )}
                {closeOrDiscard && (
                    <Text style={styles.warnText}>{t('bounds.closeOrDiscard')}</Text>
                )}

                {/* Notes */}
                <Text style={common.label}>{t('notesLabel')}</Text>
                <View style={common.inputWrapper}>
                    <View style={common.orangeBar} />
                    <TextInput
                        style={[common.input, styles.textArea]}
                        placeholder={t('notesPlaceholder')}
                        placeholderTextColor={colors.text2}
                        value={notes}
                        onChangeText={setNotes}
                        multiline
                        numberOfLines={3}
                        textAlignVertical="top"
                    />
                </View>

                {/* Submit */}
                <TouchableOpacity
                    style={[common.button, saveDisabled && common.buttonDisabled]}
                    onPress={handleSave}
                    disabled={saveDisabled}
                    activeOpacity={0.85}
                >
                    <Text style={[common.buttonText, saveDisabled && common.buttonTextDisabled]}>
                        {loading ? t('saving') : t('saveChanges')}
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.discardButton}
                    onPress={() => setDiscardVisible(true)}
                    disabled={loading}
                    activeOpacity={0.85}
                >
                    <Text style={styles.discardButtonText}>{t('discardSession')}</Text>
                </TouchableOpacity>

            </ScrollView>

            <ConfirmSheet
                visible={confirmVisible}
                title={t('botConfirm.title')}
                message={t('botConfirm.message')}
                confirmLabel={t('botConfirm.confirm')}
                onConfirm={() => { setConfirmVisible(false); doSave(); }}
                onCancel={() => setConfirmVisible(false)}
            />

            <ConfirmSheet
                visible={discardVisible}
                title={t('discardConfirm.title')}
                message={t('discardConfirm.message')}
                confirmLabel={t('discardConfirm.confirm')}
                destructive
                onConfirm={() => { setDiscardVisible(false); doDiscard(); }}
                onCancel={() => setDiscardVisible(false)}
            />

            <SaveErrorSheet
                error={saveError}
                onDismiss={() => setSaveError(null)}
                onEdit={(blocker) => {
                    setSaveError(null);
                    navigation.push('EditSession', { sessionId: blocker.id, status: blocker.status });
                }}
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    content: { paddingHorizontal: space.xl, paddingBottom: 40 },
    textArea: { height: 80, paddingTop: 12 },
    errorWrap: { marginBottom: 4 },

    contextCard: {
        paddingVertical: space.sm,
    },
    gameRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
    cover: { width: 60, height: 80, borderRadius: radius.md, backgroundColor: colors.bg3 },
    gameName: { fontFamily: displayFont.bold, fontSize: fs.lg, color: colors.text },
    badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
    sourceText: {
        fontFamily: displayFont.bold, fontSize: fs.xs,
        letterSpacing: capsLetterSpacing(fs.xs), color: colors.text2,
    },
    errorBadge: {
        fontFamily: displayFont.bold, fontSize: fs.xs,
        letterSpacing: capsLetterSpacing(fs.xs), color: colors.warn,
    },
    metaRow: {
        flexDirection: 'row', marginTop: space.md, paddingVertical: space.md,
        borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border,
        borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
    },
    metaCell: { flex: 1 },
    metaLabel: {
        fontFamily: displayFont.bold, fontSize: fs.xs,
        letterSpacing: capsLetterSpacing(fs.xs), color: colors.text2, marginBottom: space.xs,
    },
    metaValue: { fontFamily: bodyFont.regular, fontSize: fs.md, color: colors.text },
    metaDuration: { fontFamily: displayFont.bold, fontSize: fs.md, color: colors.orange },
    warnText: { fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.warn, marginTop: 6 },
    discardButton: {
        borderWidth: 1, borderColor: colors.warnBorder, borderRadius: radius.sm,
        paddingVertical: 13, alignItems: 'center', marginTop: 10,
    },
    discardButtonText: {
        fontFamily: displayFont.bold, fontSize: fs.sm,
        letterSpacing: capsLetterSpacing(fs.sm), color: colors.warn,
    },

    center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: space.xl },
    blockedText: {
        fontFamily: displayFont.bold, fontSize: fs.sm,
        color: colors.text2, textAlign: 'center',
    },
});
