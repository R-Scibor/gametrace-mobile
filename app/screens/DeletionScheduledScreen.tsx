import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useDeletionHandoffStore } from '../store/deletionHandoffStore';
import { daysLeftUntil, formatPurgeDateOnly } from '../utils/accountDeletion';
import { colors } from '../theme/colors';
import { bodyFont, displayFont } from '../theme/fonts';
import { common } from '../theme/styles';
import { fs, capsLetterSpacing, space } from '../theme/typography';
import ScreenHeader from '../components/ScreenHeader';
import { pluralForm } from '../utils/plural';

/**
 * Post-logout confirmation after scheduling deletion. Mounted only while
 * handoff status is present (RootNavigator exclusive branch — Task 6).
 * Both CTAs clear handoff so the navigator falls through to Auth.
 */
export default function DeletionScheduledScreen() {
  const { t, i18n } = useTranslation('account');
  const status = useDeletionHandoffStore((s) => s.status);
  const clear = useDeletionHandoffStore((s) => s.clear);

  if (!status) return null;

  const days = daysLeftUntil(status.purge_at, status.days_left);
  const date = formatPurgeDateOnly(status.purge_at);

  return (
    <SafeAreaView style={common.safe} edges={['top', 'bottom']}>
      <ScreenHeader title={t('scheduled.title')} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>{t('scheduled.eyebrow')}</Text>
        <Text style={styles.lead}>{t('scheduled.lead')}</Text>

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

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionLabel}>{t('scheduled.cancelTitle')}</Text>
          <View style={styles.sectionRule} />
        </View>
        <Text style={styles.body}>{t('scheduled.cancelBody')}</Text>

        <View style={styles.actions}>
          <TouchableOpacity
            style={common.button}
            onPress={clear}
            activeOpacity={0.7}
          >
            <Text style={common.buttonText}>{t('scheduled.loginCta')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={common.secondaryButton}
            onPress={clear}
            activeOpacity={0.7}
          >
            <Text style={common.secondaryButtonText}>{t('scheduled.okCta')}</Text>
          </TouchableOpacity>
        </View>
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
  body: {
    fontFamily: bodyFont.regular, fontSize: fs.md, color: colors.text2,
    marginTop: space.sm, lineHeight: 20,
  },
  actions: { marginTop: space.xl },
});
