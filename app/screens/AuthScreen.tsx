import { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../hooks/useAuth';
import { getHealth } from '../api/health';
import { colors } from '../theme/colors';
import { displayFont, bodyFont } from '../theme/fonts';
import { fs, capsLetterSpacing, radius, space } from '../theme/typography';
import Wordmark from '../components/Wordmark';
import { formatLinkCode, normalizeLinkCode, isCompleteLinkCode } from '../utils/linkCode';
import { DEV_USERNAME_LOGIN, DISCORD_OAUTH_LOGIN, DISCORD_CLIENT_ID, APP_VERSION } from '../config';

type Mode = 'link' | 'username';
type LinkState = 'checking' | 'up' | 'down';

function useServerLink(): LinkState {
  const [link, setLink] = useState<LinkState>('checking');
  useEffect(() => {
    let cancelled = false;
    getHealth()
      .then((health) => {
        if (!cancelled) setLink(health.status === 'ok' ? 'up' : 'down');
      })
      .catch(() => {
        if (!cancelled) setLink('down');
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return link;
}

export default function AuthScreen() {
  const { t } = useTranslation('auth');
  const [mode, setMode] = useState<Mode>('link');
  const [code, setCode] = useState('');
  const [username, setUsername] = useState('');
  const { handleLinkLogin, handleLogin, handleDiscordLogin, discordReady, loading, error } = useAuth();
  const link = useServerLink();
  const linkLabel =
    link === 'up' ? t('footerLinkStable') : link === 'down' ? t('footerLinkDown') : t('footerLinkChecking');

  const canSubmit =
    !loading && (mode === 'link' ? isCompleteLinkCode(code) : username.trim().length > 0);

  const onPress = async () => {
    if (!canSubmit) return;
    if (mode === 'link') {
      await handleLinkLogin(code);
    } else {
      await handleLogin(username.trim());
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.center}>
        <Wordmark tagline={t('tagline')} />

        <View style={styles.errorSlot}>
          {error && (
            <Text style={styles.errorText} numberOfLines={2}>
              {error}
            </Text>
          )}
        </View>

        <View style={styles.form}>
          {mode === 'link' ? (
            <>
              <Text style={styles.label}>{t('linkCodeLabel')}</Text>
              <View style={styles.inputWrapper}>
                <View style={styles.orangeBar} />
                <TextInput
                  style={styles.input}
                  value={formatLinkCode(code)}
                  onChangeText={(text) => setCode(normalizeLinkCode(text))}
                  placeholder={t('linkCodePlaceholder')}
                  placeholderTextColor={colors.text2}
                  keyboardType="number-pad"
                  maxLength={7}
                  onSubmitEditing={onPress}
                />
              </View>
            </>
          ) : (
            <>
              <Text style={styles.label}>{t('usernameLabel')}</Text>
              <View style={styles.inputWrapper}>
                <View style={styles.orangeBar} />
                <TextInput
                  style={styles.input}
                  value={username}
                  onChangeText={setUsername}
                  placeholder={t('usernamePlaceholder')}
                  placeholderTextColor={colors.text2}
                  autoCapitalize="none"
                  autoCorrect={false}
                  onSubmitEditing={onPress}
                />
              </View>
            </>
          )}

          <TouchableOpacity
            style={[styles.button, !canSubmit && styles.buttonDisabled]}
            onPress={onPress}
            disabled={!canSubmit}
          >
            <Text style={[styles.buttonText, !canSubmit && styles.buttonTextDisabled]}>
              {loading ? t('connecting') : t('signIn')}
            </Text>
          </TouchableOpacity>

          {DISCORD_OAUTH_LOGIN && DISCORD_CLIENT_ID ? (
            <>
              <View style={styles.orDivider}>
                <View style={styles.orLine} />
                <Text style={styles.orText}>{t('or')}</Text>
                <View style={styles.orLine} />
              </View>
              <TouchableOpacity
                style={[styles.discordButton, (!discordReady || loading) && styles.buttonDisabled]}
                onPress={handleDiscordLogin}
                disabled={!discordReady || loading}
              >
                <Text style={styles.discordButtonText}>{t('signInDiscord')}</Text>
              </TouchableOpacity>
            </>
          ) : null}
        </View>

        <View style={styles.helper}>
          {mode === 'link' ? (
            <>
              <Text style={styles.helperLine}>{t('helperLink')}</Text>
              <Text style={styles.helperLine}>{t('helperLinkAlt')}</Text>
            </>
          ) : (
            <Text style={styles.helperLine}>{t('helperUsername')}</Text>
          )}

          {DEV_USERNAME_LOGIN && (
            <TouchableOpacity
              style={styles.switcher}
              onPress={() => setMode(mode === 'link' ? 'username' : 'link')}
            >
              <Text style={styles.switcherText}>
                {mode === 'link' ? t('switchToUsername') : t('switchToCode')}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View style={styles.footer}>
        <View style={styles.footerLeft}>
          <View
            style={[
              styles.footerDot,
              link === 'up' ? styles.footerDotUp : link === 'down' ? styles.footerDotDown : styles.footerDotChecking,
            ]}
          />
          <Text style={[styles.footerText, link === 'up' && styles.footerTextUp, link === 'down' && styles.footerTextDown]}>
            {linkLabel}
          </Text>
        </View>
        <Text style={styles.footerText}>v{APP_VERSION}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: {
    flex: 1, justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: 28,
  },
  errorSlot: { minHeight: 20, justifyContent: 'center', marginBottom: space.md, alignSelf: 'stretch' },
  form: { width: '100%', gap: space.md },
  label: {
    fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
    color: colors.text2,
  },
  inputWrapper: {
    flexDirection: 'row',
    backgroundColor: colors.bg3,
    borderWidth: 1,
    borderColor: colors.borderBright,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  orangeBar: {
    width: 2,
    backgroundColor: colors.orange,
  },
  input: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontFamily: bodyFont.regular,
    fontSize: 16,
    color: colors.text,
    borderWidth: 0,
  },
  button: {
    backgroundColor: colors.orange, borderRadius: radius.sm,
    paddingVertical: 15, alignItems: 'center', marginTop: space.xs,
  },
  buttonDisabled: { backgroundColor: colors.bg4 },
  buttonText: {
    fontFamily: displayFont.bold, fontSize: fs.sm, letterSpacing: capsLetterSpacing(fs.sm),
    color: colors.buttonTextOnOrange,
  },
  buttonTextDisabled: { color: colors.text2 },
  orDivider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: space.xs },
  orLine: { flex: 1, height: 1, backgroundColor: colors.border },
  orText: {
    fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs), color: colors.text2,
  },
  discordButton: {
    borderWidth: 1, borderColor: colors.orange, borderRadius: radius.sm,
    paddingVertical: 14, alignItems: 'center',
  },
  discordButtonText: {
    fontFamily: displayFont.bold, fontSize: fs.sm, letterSpacing: capsLetterSpacing(fs.sm), color: colors.orange,
  },
  errorText: {
    fontFamily: bodyFont.regular, fontSize: fs.sm, lineHeight: 18, color: colors.orange,
    textAlign: 'center',
  },
  helper: { marginTop: 32, alignItems: 'center' },
  helperLine: {
    fontFamily: bodyFont.regular, fontSize: fs.xs, color: colors.text2,
    lineHeight: 18, textAlign: 'center',
  },
  switcher: { marginTop: space.lg, paddingVertical: 6 },
  switcherText: {
    fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
    color: colors.orange,
  },
  footer: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: space.xl, paddingBottom: space.lg,
  },
  footerLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  footerDot: { width: 6, height: 6 },
  footerDotChecking: { backgroundColor: colors.text2 },
  footerDotUp: { backgroundColor: colors.orange },
  footerDotDown: { backgroundColor: colors.danger },
  footerText: {
    fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
    color: colors.text2,
  },
  footerTextUp: { color: colors.orange },
  footerTextDown: { color: colors.danger },
});
