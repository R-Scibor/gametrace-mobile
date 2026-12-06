import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useDeletionHandoffStore } from '../store/deletionHandoffStore';
import { colors } from '../theme/colors';
import { bodyFont, displayFont } from '../theme/fonts';
import { common } from '../theme/styles';
import { fs, capsLetterSpacing, space } from '../theme/typography';
import ScreenHeader from '../components/ScreenHeader';
import SectionHeader from '../components/SectionHeader';
import DeletionStatusPanel from '../components/DeletionStatusPanel';

/**
 * Post-logout confirmation after scheduling deletion. Mounted only while
 * handoff status is present (RootNavigator exclusive branch — Task 6).
 * Both CTAs clear handoff so the navigator falls through to Auth.
 */
export default function DeletionScheduledScreen() {
  const { t } = useTranslation('account');
  const status = useDeletionHandoffStore((s) => s.status);
  const clear = useDeletionHandoffStore((s) => s.clear);

  if (!status) return null;

  return (
    <SafeAreaView style={common.safe} edges={['top', 'bottom']}>
      <ScreenHeader title={t('scheduled.title')} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>{t('scheduled.eyebrow')}</Text>
        <Text style={styles.lead}>{t('scheduled.lead')}</Text>

        <DeletionStatusPanel status={status} />

        <SectionHeader label={t('scheduled.cancelTitle')} style={styles.sectionHeader} />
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
  sectionHeader: {
    marginTop: space.xl + space.sm, marginBottom: space.xs,
  },
  body: {
    fontFamily: bodyFont.regular, fontSize: fs.md, color: colors.text2,
    marginTop: space.sm, lineHeight: 20,
  },
  actions: { marginTop: space.xl },
});
