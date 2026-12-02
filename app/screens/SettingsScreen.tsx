import { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Modal, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, CompositeNavigationProp } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { SettingsStackParamList, TabParamList, RootStackParamList } from '../navigation/types';
import { useAuthStore } from '../store/authStore';
import { useServerStore } from '../store/serverStore';
import { useReportStore } from '../store/reportStore';
import { useChangeServer } from './useChangeServer';
import { useTimezone } from './useTimezone';
import { useBotReminderSetting } from './useBotReminderSetting';
import { useLanguage } from '../hooks/useLanguage';
import { isLanguage, type Language } from '../i18n/resolve';
import { logout as logoutApi } from '../api/profile';
import { getHealth } from '../api/health';
import { HealthResponse } from '../types/api';
import { useAlertStore } from '../store/alertStore';
import ConfirmSheet from '../components/ConfirmSheet';
import AlertSheet from '../components/AlertSheet';
import TimezonePicker from '../components/TimezonePicker';
import PolicyBody from '../components/PolicyBody';
import { BottomSheet } from '../components/BottomSheet';
import { formatUptime, botColor } from '../utils/bot';
import { graceDaysFrom } from '../utils/accountDeletion';
import { formatAppVersion, updateLabel } from '../utils/appVersion';
import { colors } from '../theme/colors';
import { bodyFont, displayFont } from '../theme/fonts';
import { common } from '../theme/styles';
import { fs, capsLetterSpacing, radius, space } from '../theme/typography';
import ScreenHeader from '../components/ScreenHeader';
import { ChevronRightIcon } from '../components/icons/UiIcons';

function SectionHeaderLocal({ title }: { title: string }) {
    return (
        <View style={styles.sectionHeader}>
            <Text style={styles.sectionHeaderText}>{title}</Text>
            <View style={styles.sectionLine} />
        </View>
    );
}

function SettingsRow({ label, subtext, children }: { label: string, subtext?: string, children: React.ReactNode }) {
    return (
        <View style={styles.row}>
            <View style={styles.rowInfo}>
                <Text style={styles.rowLabel}>{label}</Text>
                {subtext ? <Text style={styles.rowSubtext}>{subtext}</Text> : null}
            </View>
            <View style={styles.rowControl}>
                {children}
            </View>
        </View>
    );
}

type SettingsNavigationProp = CompositeNavigationProp<
    NativeStackNavigationProp<SettingsStackParamList, 'SettingsMain'>,
    CompositeNavigationProp<
        BottomTabNavigationProp<TabParamList, 'Settings'>,
        NativeStackNavigationProp<RootStackParamList>
    >
>;

export default function SettingsScreen() {
    const navigation = useNavigation<SettingsNavigationProp>();
    const { t, i18n } = useTranslation('settings');
    const { t: tc } = useTranslation('common');
    const { t: ts } = useTranslation('server');
    const { user, isAdmin, logout } = useAuthStore();
    const openReport = useReportStore((s) => s.open);
    const { timezone, select: selectTimezone, sync: syncTimezone, error: tzError, clearError: clearTzError } = useTimezone();
    const {
        select: selectLanguage,
        isPending: languagePending,
        error: langError,
        clearError: clearLangError,
    } = useLanguage();
    const {
        enabled: botReminders,
        toggle: toggleBotReminders,
        error: botReminderError,
        clearError: clearBotReminderError,
    } = useBotReminderSetting();
    const activeLanguage: Language = isLanguage(i18n.language) ? i18n.language : 'pl';
    const serverUrl = useServerStore((s) => s.serverUrl);
    const { change, confirmInsecure, loading: changeLoading } = useChangeServer();
    const [serverModalOpen, setServerModalOpen] = useState(false);
    const [serverInput, setServerInput] = useState('');
    const [serverError, setServerError] = useState<string | null>(null);
    const [insecureUrl, setInsecureUrl] = useState<string | null>(null);

    const submitServerChange = async () => {
        if (changeLoading) return;
        setServerError(null);
        const result = await change(serverInput);
        if (result.status === 'ok') {
            setServerModalOpen(false);
        } else if (result.status === 'insecure') {
            setInsecureUrl(result.baseUrl);
        } else if (result.status === 'invalid') {
            setServerError(ts('errors.invalid'));
        } else {
            setServerError(ts('errors.unreachable'));
        }
    };

    const [loading, setLoading] = useState(false);
    const [health, setHealth] = useState<HealthResponse | null>(null);
    const graceDays = graceDaysFrom(health);
    const [policyOpen, setPolicyOpen] = useState(false);
    const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

    useEffect(() => {
        (async () => {
            try {
                setHealth(await getHealth());
            } catch {
                // TODO
            }
        })();
        syncTimezone();
    }, []);

    const handleLogout = async () => {
        if (loading) return;
        setLogoutConfirmOpen(false);
        setLoading(true);
        try {
            await logoutApi();
        } catch {
            // Local logout still proceeds — never strand someone in a signed-in
            // shell because the network failed — but the server session may live
            // on, which the user needs to know about.
            useAlertStore.getState().showAlert(t('logoutFailed.title'), t('logoutFailed.message'));
        }
        // `loading` is intentionally never reset here: logout() unmounts this
        // screen via the auth tree swap, so there is no setState-after-unmount
        // and no stuck button. Do not add a `finally { setLoading(false) }` —
        // it would fire after unmount.
        logout();
    };

    return (
        <SafeAreaView style={common.safe} edges={['top']}>
            <ScreenHeader title={t('title')} />
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

                {/* Account */}
                <SectionHeaderLocal title={t('sections.account')} />
                <SettingsRow
                    label={t('account.user')}
                    subtext={user?.discordId ? t('account.userId', { id: user.discordId }) : undefined}
                >
                    <Text style={styles.rowValue}>{user?.username ?? '-'}</Text>
                </SettingsRow>
                {isAdmin && (
                    <SettingsRow label={t('account.permissions')}>
                        <Text style={styles.adminText}>{t('account.admin')}</Text>
                    </SettingsRow>
                )}
                <SettingsRow
                    label={t('account.delete')}
                    subtext={
                        isAdmin
                            ? t('account.deleteAdmin')
                            : graceDays == null
                              ? undefined
                              : t('account.deleteSub', { days: graceDays })
                    }
                >
                    <TouchableOpacity
                        style={[styles.deleteButton, isAdmin && styles.deleteButtonDisabled]}
                        onPress={() => navigation.navigate('DeleteAccount')}
                        disabled={isAdmin}
                        activeOpacity={0.7}
                    >
                        <Text style={[styles.deleteButtonText, isAdmin && styles.deleteButtonTextDisabled]}>
                            {t('account.deleteAction')}
                        </Text>
                    </TouchableOpacity>
                </SettingsRow>

                {/* Appearance */}
                <SectionHeaderLocal title={t('sections.preferences')} />
                <SettingsRow label={t('preferences.language')}>
                    <View style={styles.langChips}>
                        {(['pl', 'en'] as const).map((lng) => {
                            const selected = activeLanguage === lng;
                            return (
                                <TouchableOpacity
                                    key={lng}
                                    style={[styles.langChip, selected && styles.langChipSelected]}
                                    onPress={() => selectLanguage(lng)}
                                    disabled={languagePending}
                                    activeOpacity={0.8}
                                >
                                    <Text style={[styles.langChipText, selected && styles.langChipTextSelected]}>
                                        {tc(`language.${lng}`)}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </SettingsRow>

                <View style={styles.tzBlock}>
                    <Text style={styles.rowLabel}>{t('preferences.timezone')}</Text>
                    <TimezonePicker value={timezone} onSelect={selectTimezone} />
                </View>

                {botReminders != null && (
                    <SettingsRow label={t('preferences.botReminder')} subtext={t('preferences.botReminderSub')}>
                        <Switch
                            value={botReminders}
                            onValueChange={(next) => void toggleBotReminders(next)}
                            trackColor={{ false: colors.bg4, true: colors.orangeDim }}
                            thumbColor={botReminders ? colors.orange : colors.text2}
                            accessibilityLabel={t('preferences.botReminder')}
                        />
                    </SettingsRow>
                )}

                {/* Status */}
                <SectionHeaderLocal title={t('sections.status')} />
                <SettingsRow label={t('status.bot')}>
                    <Text style={[styles.statusValue, health && botColor(health.bot.status)]}>
                        {health ? health.bot.status.toUpperCase() : '-'}
                    </Text>
                </SettingsRow>
                {health?.bot.uptime_seconds != null && (
                    <SettingsRow label={t('status.botUptime')}>
                        <Text style={styles.statusValue}>{formatUptime(health.bot.uptime_seconds)}</Text>
                    </SettingsRow>
                )}

                {/* Data */}
                <SectionHeaderLocal title={t('sections.data')} />
                <TouchableOpacity style={styles.row} activeOpacity={0.7} onPress={() => navigation.navigate('Trash')}>
                    <View style={styles.rowInfo}>
                        <Text style={styles.rowLabel}>{t('data.trash')}</Text>
                        <Text style={styles.rowSubtext}>{t('data.trashSub')}</Text>
                    </View>
                    <ChevronRightIcon size={14} color={colors.text2} />
                </TouchableOpacity>

                <TouchableOpacity style={styles.row} activeOpacity={0.7} onPress={() => setPolicyOpen(true)}>
                    <View style={styles.rowInfo}>
                        <Text style={styles.rowLabel}>{t('data.privacy')}</Text>
                        <Text style={styles.rowSubtext}>{t('data.privacySub')}</Text>
                    </View>
                    <ChevronRightIcon size={14} color={colors.text2} />
                </TouchableOpacity>

                {/* Connection */}
                <SectionHeaderLocal title={t('sections.connection')} />
                <TouchableOpacity
                    style={styles.row}
                    activeOpacity={0.7}
                    onPress={() => { setServerInput(''); setServerError(null); setServerModalOpen(true); }}
                >
                    <View style={styles.rowInfo}>
                        <Text style={styles.rowLabel}>{t('connection.server')}</Text>
                        <Text style={styles.rowSubtext} numberOfLines={1}>{serverUrl ?? '-'}</Text>
                    </View>
                    <ChevronRightIcon size={14} color={colors.text2} />
                </TouchableOpacity>

                {/* Feedback */}
                <SectionHeaderLocal title={t('sections.feedback')} />
                <TouchableOpacity style={styles.row} activeOpacity={0.7} onPress={openReport}>
                    <View style={styles.rowInfo}>
                        <Text style={styles.rowLabel}>{t('feedback.send')}</Text>
                        <Text style={styles.rowSubtext}>{t('feedback.sendSub')}</Text>
                    </View>
                    <ChevronRightIcon size={14} color={colors.text2} />
                </TouchableOpacity>

                {/* Logout */}
                <TouchableOpacity
                    style={[common.secondaryButton, styles.logout]}
                    onPress={() => setLogoutConfirmOpen(true)}
                    disabled={loading}
                    activeOpacity={0.7}
                >
                    <Text style={common.secondaryButtonText}>
                        {loading ? t('logoutPending') : t('logout')}
                    </Text>
                </TouchableOpacity>

                <View style={styles.footer}>
                    <View style={styles.hairline} />
                    <View style={styles.footerIdentity}>
                        <Text style={styles.version}>
                            {`GAMETRACE ${formatAppVersion()}`}
                        </Text>
                        {/* Second line, not appended to the first: a single line with caps
                            tracking overflows a short screen. */}
                        <Text style={styles.versionDetail}>
                            {[updateLabel(), `API ${health?.version ?? '-'}`]
                                .filter(Boolean)
                                .join(', ')}
                        </Text>
                    </View>
                    <View style={styles.hairline} />
                </View>

            </ScrollView>

            <ConfirmSheet
                visible={logoutConfirmOpen}
                title={t('logoutConfirm.title')}
                message={t('logoutConfirm.message')}
                confirmLabel={t('logoutConfirm.confirm')}
                onConfirm={handleLogout}
                onCancel={() => setLogoutConfirmOpen(false)}
            />

            <BottomSheet
                visible={policyOpen}
                onClose={() => setPolicyOpen(false)}
                title={t('data.privacy')}
            >
                <PolicyBody showTitle={false} />
            </BottomSheet>

            <AlertSheet
                visible={tzError}
                message={t('errors.timezoneSave')}
                onDismiss={clearTzError}
            />

            <AlertSheet
                visible={langError}
                message={t('errors.languageSave')}
                onDismiss={clearLangError}
            />

            <AlertSheet
                visible={botReminderError}
                message={t('errors.botReminderSave')}
                onDismiss={clearBotReminderError}
            />

            <Modal visible={serverModalOpen} transparent animationType="fade" onRequestClose={() => setServerModalOpen(false)}>
                <View style={styles.modalBackdrop}>
                    <View style={styles.modalCard}>
                        <Text style={styles.modalTitle}>{t('serverModal.title')}</Text>
                        <Text style={styles.modalHint}>{t('serverModal.hint')}</Text>
                        <View style={styles.inputWrapper}>
                            <View style={styles.orangeBar} />
                            <TextInput
                                style={styles.modalInput}
                                value={serverInput}
                                onChangeText={setServerInput}
                                placeholder={ts('addressPlaceholder')}
                                placeholderTextColor={colors.text2}
                                autoCapitalize="none"
                                autoCorrect={false}
                                keyboardType="url"
                            />
                        </View>
                        {serverError ? <Text style={styles.modalError}>{serverError}</Text> : null}
                        <View style={styles.modalActions}>
                            <TouchableOpacity onPress={() => setServerModalOpen(false)}>
                                <Text style={styles.modalCancel}>{tc('actions.cancel')}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity onPress={submitServerChange} disabled={changeLoading}>
                                <Text style={styles.modalConfirm}>
                                    {changeLoading ? ts('connecting') : ts('connect')}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            <ConfirmSheet
                visible={insecureUrl != null}
                title={ts('insecure.title')}
                message={ts('insecure.message')}
                confirmLabel={ts('insecure.confirm')}
                destructive
                onConfirm={() => { if (insecureUrl) confirmInsecure(insecureUrl); setInsecureUrl(null); setServerModalOpen(false); }}
                onCancel={() => setInsecureUrl(null)}
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    content: { paddingHorizontal: space.xl, paddingBottom: space.md },

    sectionHeader: {
        flexDirection: 'row', alignItems: 'center', gap: space.sm,
        marginTop: space.xl + space.sm, marginBottom: space.xs,
    },
    sectionHeaderText: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.text2,
    },
    sectionLine: { flex: 1, height: 1, backgroundColor: colors.border },

    row: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingVertical: space.md,
        borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    rowInfo: { flex: 1, paddingRight: space.md },
    rowLabel: { fontFamily: bodyFont.regular, fontSize: fs.md, color: colors.text },
    rowSubtext: { fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.text2, marginTop: 2 },
    rowControl: { flexDirection: 'row', alignItems: 'center' },
    rowValue: { fontFamily: bodyFont.medium, fontSize: fs.md, color: colors.text },

    adminText: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.orange,
    },

    deleteButton: {
        backgroundColor: 'transparent',
        borderWidth: 1, borderColor: colors.warn, borderRadius: radius.md,
        paddingHorizontal: space.md, paddingVertical: 8,
    },
    deleteButtonDisabled: { borderColor: colors.border },
    deleteButtonText: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.warn,
    },
    deleteButtonTextDisabled: { color: colors.text2 },

    tzBlock: {
        paddingTop: space.md, paddingBottom: space.sm,
        borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    langChips: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
    langChip: {
        backgroundColor: 'transparent',
        borderWidth: 1, borderColor: colors.borderBright, borderRadius: radius.md,
        paddingHorizontal: space.md, paddingVertical: 8,
    },
    langChipSelected: { borderColor: colors.orange },
    langChipText: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.text2,
    },
    langChipTextSelected: { color: colors.orange },

    statusValue: { fontFamily: bodyFont.medium, fontSize: fs.md, color: colors.text },

    logout: { marginTop: space.xl + space.sm },

    footer: {
        marginTop: space.xl + space.sm,
        flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.sm,
    },
    hairline: { flex: 1, height: 1, backgroundColor: colors.border },
    footerIdentity: { alignItems: 'center' },
    version: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.text2, paddingHorizontal: space.md,
    },
    versionDetail: {
        fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.text2,
        paddingHorizontal: space.md, marginTop: 3,
    },

    inputWrapper: {
        flexDirection: 'row', backgroundColor: colors.bg3, borderWidth: 1,
        borderColor: colors.borderBright, borderRadius: radius.sm, overflow: 'hidden', marginTop: space.md,
    },
    orangeBar: { width: 2, backgroundColor: colors.orange },
    modalInput: {
        flex: 1, paddingHorizontal: 14, paddingVertical: space.md,
        fontFamily: bodyFont.regular, fontSize: 15, color: colors.text, borderWidth: 0,
    },
    modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', paddingHorizontal: 28 },
    modalCard: {
        backgroundColor: colors.bg2, borderWidth: 1, borderColor: colors.borderBright,
        borderRadius: radius.sm, padding: space.xl,
    },
    modalTitle: { fontFamily: displayFont.bold, fontSize: fs.lg, color: colors.text },
    modalHint: { fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.text2, marginTop: 6 },
    modalError: { fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.orange, marginTop: space.sm },
    modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 24, marginTop: 18 },
    modalCancel: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.text2,
    },
    modalConfirm: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.orange,
    },
});
