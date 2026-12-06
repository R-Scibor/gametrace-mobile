import { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { cancelDeletion, logout as logoutApi } from '../api/profile';
import { useAuthStore } from '../store/authStore';
import { colors } from '../theme/colors';
import { bodyFont, displayFont } from '../theme/fonts';
import { common } from '../theme/styles';
import { fs, capsLetterSpacing, space } from '../theme/typography';
import ScreenHeader from '../components/ScreenHeader';
import SectionHeader from '../components/SectionHeader';
import DeletionStatusPanel from '../components/DeletionStatusPanel';

const CAVEAT_KEYS = ['restore', 'lost', 'permanent'] as const;

/**
 * Blocking cancel gate while authStore.pendingDeletion is set.
 * Exclusive RootNavigator branch is Task 6/10 — clearing pending lets Main show.
 */
export default function PendingDeletionScreen() {
  const { t } = useTranslation('account');
  const pending = useAuthStore((s) => s.pendingDeletion);
  const setPending = useAuthStore((s) => s.setPendingDeletion);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [msgTone, setMsgTone] = useState<'ok' | 'err'>('ok');

  if (!pending && !msg) return null;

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

        {pending ? <DeletionStatusPanel status={pending} /> : null}

        {pending ? (
          <>
            <SectionHeader label={t('pending.caveatsLabel')} style={styles.sectionHeader} />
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
  sectionHeader: {
    marginTop: space.xl + space.sm, marginBottom: space.xs,
  },
  listRow: { paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  listText: { fontFamily: bodyFont.regular, fontSize: fs.md, color: colors.text, lineHeight: 20 },
  feedback: {
    fontFamily: bodyFont.regular, fontSize: fs.md, color: colors.text,
    marginTop: space.lg, lineHeight: 18,
  },
  feedbackErr: { color: colors.warn },
  actions: { marginTop: space.xl },
});
