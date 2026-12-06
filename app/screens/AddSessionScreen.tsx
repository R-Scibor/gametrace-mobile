import { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { TabParamList } from '../navigation/types';
import DateTimeField from '../components/DateTimeField';
import GamePicker from '../components/GamePicker';
import ScreenHeader from '../components/ScreenHeader';
import { createSession } from '../api/sessions';
import { useGamesStore } from '../store/gamesStore';
import { useSessionsStore } from '../store/sessionsStore';
import { colors } from '../theme/colors';
import { bodyFont } from '../theme/fonts';
import { common } from '../theme/styles';
import { fs, space } from '../theme/typography';
import SaveErrorSheet from '../components/SaveErrorSheet';
import { sessionSaveError, type SaveError } from '../utils/conflict';
import { boundsI18nKey, sessionBounds, toApiInstant } from '../utils/sessionBounds';

function combineDateTime(date?: string | null, time?: string | null): Date | null {
    if (!date || !time) return null;
    const d = new Date(`${date}T${time}:00`);
    return isNaN(d.getTime()) ? null : d;
}

export default function AddSessionScreen() {
    const navigation = useNavigation();
    const route = useRoute<RouteProp<TabParamList, 'AddSession'>>();
    const prefill = route.params;
    const { t } = useTranslation('sessions');

    const [gameId, setGameId] = useState<number | null>(prefill?.gameId ?? null);
    const [startTime, setStartTime] = useState<Date | null>(null);
    const [endTime, setEndTime] = useState<Date | null>(null);
    const [notes, setNotes] = useState(prefill?.note ?? '');
    const [loading, setLoading] = useState(false);
    const [saveError, setSaveError] = useState<SaveError | null>(null);

    const prefillGameId = prefill?.gameId;
    const prefillDate = prefill?.date;
    const prefillStart = prefill?.startTime;
    const prefillEnd = prefill?.endTime;
    const prefillNote = prefill?.note;

    useEffect(() => {
        if (prefillGameId !== undefined) setGameId(prefillGameId);
        if (prefillNote !== undefined) setNotes(prefillNote);
        const start = combineDateTime(prefillDate, prefillStart);
        const end = combineDateTime(prefillDate, prefillEnd);
        if (start) setStartTime(start);
        if (end) setEndTime(end);
    }, [prefillGameId, prefillDate, prefillStart, prefillEnd, prefillNote]);

    const bounds = startTime && endTime ? sessionBounds(startTime, endTime, { create: true }) : null;

    const handleSubmit = async () => {
        if (loading) return;
        if (!gameId || !startTime || !endTime) {
            setSaveError({ kind: 'message', message: t('validation') });
            return;
        }
        if (bounds) {
            setSaveError({ kind: 'message', message: t(boundsI18nKey(bounds)) });
            return;
        }
        setLoading(true);
        try {
            await createSession({
                game_id: gameId,
                start_time: toApiInstant(startTime),
                end_time: toApiInstant(endTime),
                notes: notes.trim() || undefined,
            });
            useSessionsStore.getState().invalidate();
            useGamesStore.getState().invalidate();
            setGameId(null);
            setStartTime(null);
            setEndTime(null);
            setNotes('');
            navigation.goBack();
        } catch (e: any) {
            if (__DEV__) console.log('createSession failed', e?.response?.status, e?.response?.data, e?.message);
            setSaveError(sessionSaveError(e, t('errors.createFailed')));
        }
        setLoading(false);
    };

    return (
        <SafeAreaView style={common.safe} edges={['top']}>
            <ScreenHeader title={t('addTitle')} />
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

                {/* Game picker */}
                <Text style={common.label}>{t('gameLabel')}</Text>
                <GamePicker
                    value={gameId}
                    onChange={setGameId}
                    initialQuery={prefill?.gameName}
                    disabled={loading}
                />

                {/* Start time */}
                <Text style={common.label}>{t('startLabel')}</Text>
                <DateTimeField value={startTime} onChange={setStartTime} />

                {/* End time */}
                <Text style={common.label}>{t('endLabel')}</Text>
                <DateTimeField value={endTime} onChange={setEndTime} />
                {bounds && (
                    <Text style={styles.warnText}>{t(boundsI18nKey(bounds))}</Text>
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
                    style={[common.button, loading && common.buttonDisabled]}
                    onPress={handleSubmit}
                    disabled={loading}
                    activeOpacity={0.85}
                >
                    <Text style={[common.buttonText, loading && common.buttonTextDisabled]}>
                        {loading ? t('saving') : t('saveSession')}
                    </Text>
                </TouchableOpacity>

                {/* Voice */}
                <TouchableOpacity
                    style={common.secondaryButton}
                    onPress={() => navigation.navigate('Voice')}
                    activeOpacity={0.7}
                >
                    <Text style={common.secondaryButtonText}>{t('recordVoice')}</Text>
                </TouchableOpacity>

            </ScrollView>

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
    content: { paddingHorizontal: space.xl, paddingBottom: 40 },
    textArea: { height: 80, paddingTop: 12 },
    warnText: { fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.warn, marginTop: 6 },
});
