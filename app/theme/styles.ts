import { StyleSheet } from 'react-native';
import { colors } from './colors';
import { displayFont, bodyFont } from './fonts';
import { fs, capsLetterSpacing, radius } from './typography';

export const common = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },

    eyebrow: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.orange, marginBottom: 4,
    },
    title: {
        fontFamily: displayFont.bold, fontSize: 22, letterSpacing: -0.5, color: colors.text,
    },
    label: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.text2, marginTop: 20, marginBottom: 8,
    },

    headerTop: { flexDirection: 'row', alignItems: 'baseline', gap: 14 },
    back: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.text2,
    },

    inputWrapper: {
        flexDirection: 'row',
        backgroundColor: colors.bg3,
        borderWidth: 1, borderColor: colors.borderBright,
        borderRadius: radius.sm, overflow: 'hidden',
    },
    orangeBar: { width: 2, backgroundColor: colors.orange },
    input: {
        flex: 1, paddingHorizontal: 14, paddingVertical: 12,
        fontFamily: bodyFont.regular, fontSize: 15, color: colors.text,
    },

    button: {
        backgroundColor: colors.orange, borderRadius: radius.sm,
        paddingVertical: 15, alignItems: 'center', marginTop: 32,
    },
    buttonDisabled: { backgroundColor: colors.bg4 },
    buttonText: {
        fontFamily: displayFont.bold, fontSize: fs.sm, letterSpacing: capsLetterSpacing(fs.sm),
        color: colors.buttonTextOnOrange,
    },
    buttonTextDisabled: { color: colors.text2 },
    secondaryButton: {
        borderWidth: 1, borderColor: colors.borderBright, borderRadius: radius.sm,
        paddingVertical: 13, alignItems: 'center', marginTop: 10,
    },
    secondaryButtonText: {
        fontFamily: displayFont.bold, fontSize: fs.sm, letterSpacing: capsLetterSpacing(fs.sm),
        color: colors.text2,
    },

    // Loading, empty and error messages: centered, muted, no box.
    stateText: {
        fontFamily: bodyFont.regular, fontSize: fs.sm, color: colors.text2,
        textAlign: 'center', paddingVertical: 32,
    },
});

/** RefreshControl colors shared by every pull-to-refresh list. */
export const refreshColors = {
    tintColor: colors.orange,
    colors: [colors.orange],
    progressBackgroundColor: colors.bg3,
};
