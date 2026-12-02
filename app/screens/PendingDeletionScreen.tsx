import { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { cancelDeletion, logout as logoutApi } from '../api/profile';
import { useAuthStore } from '../store/authStore';
import { daysLeftUntil, formatPurgeDateOnly } from '../utils/accountDeletion';
import { colors } from '../theme/colors';
import { bodyFont, displayFont } from '../theme/fonts';
import { common } from '../theme/styles';
import { fs, capsLetterSpacing, space } from '../theme/typography';
import ScreenHeader from '../components/ScreenHeader';
import { pluralForm } from '../utils/plural';

const CAVEAT_KEYS = ['restore', 'lost', 'permanent'] as const;

/**
 * Blocking cancel gate while authStore.pendingDeletion is set.
 * Exclusive RootNavigator branch is Task 6/10 — clearing pending lets Main show.
 */
export default function PendingDeletionScreen() {
  const { t, i18n } = useTranslation('account');
  const pending = useAuthStore((s) => s.pendingDeletion);
  const setPending = useAuthStore((s) => s.setPendingDeletion);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [msgTone, setMsgTone] = useState<'ok' | 'err'>('ok');

  if (!pending && !msg) return null;

  const days = pending
    ? daysLeftUntil(pending.purge_at, pending.days_left)
    : 0;
  const date = pending ? formatPurgeDateOnly(pending.purge_at) : '';

  const onCancel = async () => {
    if (busy || !pending) return;
    setBusy(true);
    setMsg(null);
    try {
      const result = await cancelDeletion();
      setPending(null);
      setMsgTone('ok');
      setMsg(
        result === 'cancelled'
          ? t('pending.cancelled')
          : t('pending.notScheduled'),
      );
    } catch {
      setMsgTone('err');
      setMsg(t('pending.cancelFailed'));
    } finally {
      setBusy(false);
    }
  };

  const onLogout = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await logoutApi();
    } catch {
      /* best-effort */
    }
    useAuthStore.getState().logout();
    setBusy(false);
  };

  return (
    <SafeAreaView style={common.safe} edges={['top', 'bottom']}>
      <ScreenHeader title={t('pending.title')} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>{t('pending.eyebrow')}</Text>
        <Text style={styles.lead}>{t('pending.lead')}</Text>

        {pending ? (
          <View style={styles.panel}>
            <View style={styles.panelItem}>
              <Text style={styles.panelLabel}>{t('status.purgeLabel')}</Text>
              <Text style={styles.panelValue}>
                {t('status.purgeValue', { date })}
              </Text>
            </View>
            <View style={styles.panelItem}>
              <Text style={styles.panelLabel}>{t('status.daysLeftLabel')}</Text>
              <Text style={styles.panelValue}>
                {t(`status.daysLeft${pluralForm(i18n.language, days)}`, { count: days })}
              </Text>
            </View>
            <Text style={styles.panelNote}>{t('status.purgeNote')}</Text>
          </View>
        ) : null}

        {pending ? (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionLabel}>{t('pending.caveatsLabel')}</Text>
              <View style={styles.sectionRule} />
            </View>
            {CAVEAT_KEYS.map((key) => (
              <View key={key} style={styles.listRow}>
                <Text style={styles.listText}>
                  {t(`pending.caveats.${key}`)}
                </Text>
              </View>
            ))}
          </>
        ) : null}

        {msg ? (
          <Text
            style={[styles.feedback, msgTone === 'err' && styles.feedbackErr]}
          >
            {msg}
          </Text>
        ) : null}

        {pending ? (
          <View style={styles.actions}>
            <TouchableOpacity
              style={[common.button, busy && common.buttonDisabled]}
              onPress={onCancel}
              disabled={busy}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  common.buttonText,
                  busy && common.buttonTextDisabled,
                ]}
              >
                {t('pending.cancelCta')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={common.secondaryButton}
              onPress={onLogout}
              disabled={busy}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  common.secondaryButtonText,
                  busy && common.buttonTextDisabled,
                ]}
              >
                {t('pending.logoutCta')}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.xl, paddingBottom: space.md },
  eyebrow: {
    fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
    color: colors.warn,
  },
  lead: {
    fontFamily: bodyFont.regular, fontSize: fs.md, color: colors.text2,
    marginTop: space.sm, lineHeight: 20,
  },
  panel: { marginTop: space.lg },
  panelItem: {
    paddingVertical: space.md, gap: 4,
    borderTopWidth: 1, borderTopColor: colors.border,
  },
  panelLabel: {
    fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
    color: colors.text2,
  },
  panelValue: {
    fontFamily: bodyFont.regular, fontSize: fs.md, color: colors.text, lineHeight: 20,
  },
  panelNote: {
    fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.text2, lineHeight: 17,
    paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.border,
  },
  sectionHeader: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm,
    marginTop: space.xl + space.sm, marginBottom: space.xs,
  },
  sectionLabel: {
    fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
    color: colors.text2,
  },
  sectionRule: { flex: 1, height: 1, backgroundColor: colors.border },
  listRow: { paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  listText: { fontFamily: bodyFont.regular, fontSize: fs.md, color: colors.text, lineHeight: 20 },
  feedback: {
    fontFamily: bodyFont.regular, fontSize: fs.md, color: colors.text,
    marginTop: space.lg, lineHeight: 18,
  },
  feedbackErr: { color: colors.warn },
  actions: { marginTop: space.xl },
});
