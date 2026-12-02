import { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  BackHandler,
  Keyboard,
  Platform,
  Dimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { getHealth } from '../api/health';
import { requestDeletion } from '../api/profile';
import { useAuthStore } from '../store/authStore';
import { useDeletionHandoffStore } from '../store/deletionHandoffStore';
import { graceDaysFrom, isDeletionStatus } from '../utils/accountDeletion';
import { resumeAuthTeardown, suspendAuthTeardown } from '../utils/authTeardown';
import { colors } from '../theme/colors';
import { bodyFont, displayFont } from '../theme/fonts';
import { common } from '../theme/styles';
import { fs, capsLetterSpacing, radius, space } from '../theme/typography';
import ScreenHeader from '../components/ScreenHeader';

const INVENTORY_KEYS = ['sessions', 'library', 'tokens', 'reports', 'voice'] as const;
const CONSEQUENCE_KEYS = ['disabled', 'purge', 'cancel'] as const;

/** Extra lift so the last button is not clipped under the IME / nav scrim. */
const KEYBOARD_EXTRA = 12;

const matches = (typed: string, username: string) =>
  username.trim().length > 0 && typed.trim().toLowerCase() === username.trim().toLowerCase();

/**
 * Confirm UI is docked under a ScrollView and lifted with keyboard height.
 * Scroll/measure hacks fail when the window does not resize under the IME
 * (common with edge-to-edge RN/Expo). The list stays scrollable with the
 * keyboard open; do not use keyboardDismissMode="on-drag".
 */
export default function DeleteAccountScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation('account');
  const username = useAuthStore((s) => s.user?.username ?? '');
  const [typed, setTyped] = useState('');
  const [graceDays, setGraceDays] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const handedOff = useRef(false);

  useEffect(
    () => () => {
      if (!handedOff.current) resumeAuthTeardown();
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    getHealth()
      .then((health) => {
        if (!cancelled) setGraceDays(graceDaysFrom(health));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const unsub = navigation.addListener('beforeRemove', (e) => {
      if (!loading) return;
      e.preventDefault();
    });
    return unsub;
  }, [navigation, loading]);

  useEffect(() => {
    if (!loading) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [loading]);

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvt, (e) => {
      // Prefer screenY vs window height: more reliable with edge-to-edge than
      // endCoordinates.height alone (which can under-report and clip buttons).
      const winH = Dimensions.get('window').height;
      const fromScreenY = winH - e.endCoordinates.screenY;
      const reported = e.endCoordinates.height;
      setKeyboardHeight(Math.max(fromScreenY, reported, 0));
    });
    const hideSub = Keyboard.addListener(hideEvt, () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const canSubmit = matches(typed, username) && !loading;
  const keyboardOpen = keyboardHeight > 0;

  const onSubmit = async () => {
    if (loading || !matches(typed, username)) return;
    setError(null);
    setLoading(true);
    suspendAuthTeardown();
    try {
      const status = await requestDeletion();
      if (!isDeletionStatus(status)) {
        resumeAuthTeardown();
        setError(t('dialog.error'));
        return;
      }
      handedOff.current = true;
      useDeletionHandoffStore.getState().save(status);
      useAuthStore.getState().logout();
      resumeAuthTeardown();
    } catch (err) {
      resumeAuthTeardown();
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        useAuthStore.getState().logout();
      }
      setError(t('dialog.error'));
    } finally {
      setLoading(false);
    }
  };

  const onCancel = () => {
    if (loading) return;
    navigation.goBack();
  };

  const confirmLabel = t('dialog.confirmLabel', { username });

  // Keyboard open: pad by IME height (+ small extra so Usuń konto isn't clipped).
  // Keyboard closed: home indicator / 3-button nav inset (never collapse to 0).
  const footerPadBottom = keyboardOpen
    ? keyboardHeight + KEYBOARD_EXTRA
    : Math.max(insets.bottom, 16);

  return (
    <SafeAreaView style={common.safe} edges={['top']}>
      <ScreenHeader title={t('dialog.title')} onBack={onCancel} backLabel={t('dialog.back')} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        // "always": taps on the list don't auto-dismiss the keyboard so the
        // user can scroll inventory/consequences while typing. Drag-dismiss
        // is intentionally off (on-drag made the keyboard vanish on scroll).
        keyboardShouldPersistTaps="always"
      >
        <Text style={styles.lead}>{t('dialog.lead')}</Text>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionLabel}>{t('dialog.inventoryLabel')}</Text>
          <View style={styles.sectionRule} />
        </View>
        {INVENTORY_KEYS.map((key) => (
          <View key={key} style={styles.listRow}>
            <Text style={styles.listText}>{t(`inventory.${key}`)}</Text>
          </View>
        ))}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionLabel}>{t('dialog.consequencesLabel')}</Text>
          <View style={styles.sectionRule} />
        </View>
        {CONSEQUENCE_KEYS.map((key) => {
          if (key === 'purge' && graceDays == null) return null;
          return (
            <View key={key} style={styles.listRow}>
              <Text style={styles.listText}>
                {t(`dialog.consequences.${key}`, { days: graceDays ?? undefined })}
              </Text>
            </View>
          );
        })}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: footerPadBottom }]}>
        <Text style={styles.confirmLabel}>{confirmLabel}</Text>
        <View style={common.inputWrapper}>
          <View style={common.orangeBar} />
          <TextInput
            style={common.input}
            value={typed}
            onChangeText={setTyped}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!loading}
            accessibilityLabel={confirmLabel}
          />
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {/* Side-by-side when IME is open so the footer is shorter and more of
            the policy text stays visible above. */}
        <View style={keyboardOpen ? styles.actionsRow : styles.actionsCol}>
          <TouchableOpacity
            style={[
              common.secondaryButton,
              keyboardOpen && styles.actionHalf,
              keyboardOpen && styles.actionHalfSecondary,
            ]}
            onPress={onCancel}
            disabled={loading}
            activeOpacity={0.7}
          >
            <Text
              style={[
                common.secondaryButtonText,
                loading && common.buttonTextDisabled,
              ]}
            >
              {t('dialog.cancel')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.dangerButton,
              keyboardOpen && styles.actionHalf,
              keyboardOpen && styles.dangerButtonRow,
              !canSubmit && styles.dangerButtonDisabled,
            ]}
            onPress={onSubmit}
            disabled={!canSubmit}
            activeOpacity={0.7}
            accessibilityState={{ disabled: !canSubmit }}
          >
            <Text
              style={[
                styles.dangerButtonText,
                !canSubmit && styles.dangerButtonTextDisabled,
              ]}
            >
              {t('dialog.submit')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingHorizontal: space.xl, paddingBottom: space.md },
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
    paddingHorizontal: space.xl,
    paddingTop: space.md,
  },
  lead: {
    fontFamily: bodyFont.regular,
    fontSize: fs.md,
    color: colors.text2,
    lineHeight: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.xl + space.sm,
    marginBottom: space.xs,
  },
  sectionLabel: {
    fontFamily: displayFont.bold,
    fontSize: fs.xs,
    letterSpacing: capsLetterSpacing(fs.xs),
    color: colors.text2,
  },
  sectionRule: { flex: 1, height: 1, backgroundColor: colors.border },
  listRow: {
    paddingVertical: space.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  listText: {
    fontFamily: bodyFont.regular,
    fontSize: fs.md,
    color: colors.text,
    lineHeight: 20,
  },
  confirmLabel: {
    fontFamily: bodyFont.regular,
    fontSize: fs.sm,
    color: colors.text2,
    marginBottom: space.sm,
  },
  error: {
    fontFamily: bodyFont.regular,
    fontSize: fs.sm,
    color: colors.warn,
    marginTop: space.md,
    lineHeight: 18,
  },
  actionsCol: { marginTop: space.lg, gap: 4 },
  actionsRow: {
    marginTop: space.md,
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: space.sm,
  },
  actionHalf: {
    flex: 1,
    marginTop: 0,
  },
  actionHalfSecondary: {
    marginTop: 0,
  },
  dangerButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radius.sm,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 10,
  },
  dangerButtonRow: {
    marginTop: 0,
    justifyContent: 'center',
  },
  dangerButtonDisabled: {
    borderColor: colors.border,
  },
  dangerButtonText: {
    fontFamily: displayFont.bold,
    fontSize: fs.sm,
    letterSpacing: capsLetterSpacing(fs.sm),
    color: colors.danger,
  },
  dangerButtonTextDisabled: {
    color: colors.text2,
  },
});
