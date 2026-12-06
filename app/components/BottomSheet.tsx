import { ReactNode } from 'react';
import { Modal, Pressable, View, Text, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { colors } from '../theme/colors';
import { displayFont, bodyFont } from '../theme/fonts';
import { fs, capsLetterSpacing } from '../theme/typography';

export function BottomSheet({ visible, onClose, title, children, keyboardAware = false }: {
    visible: boolean;
    onClose: () => void;
    title: string;
    children: ReactNode;
    keyboardAware?: boolean;
}) {
    const body = (
        <View style={sheetStyles.sheet}>
            <Text style={sheetStyles.title}>{title}</Text>
            {children}
        </View>
    );

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <View style={sheetStyles.scrim}>
                {/* Scrim sits BEHIND the sheet as a sibling so the sheet body is
                    not wrapped in a Pressable (which would swallow child scroll gestures). */}
                <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
                {keyboardAware ? (
                    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                        {body}
                    </KeyboardAvoidingView>
                ) : (
                    body
                )}
            </View>
        </Modal>
    );
}

export const sheetStyles = StyleSheet.create({
    scrim: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.6)', justifyContent: 'flex-end' },
    sheet: {
        backgroundColor: colors.bg2,
        borderTopWidth: 1, borderColor: colors.borderBright,
        paddingHorizontal: 20, paddingTop: 18, paddingBottom: 28,
    },
    title: {
        fontFamily: displayFont.bold, fontSize: 14, letterSpacing: capsLetterSpacing(14),
        color: colors.text, marginBottom: 8,
        textAlign: 'center',
    },
    message: {
        fontFamily: bodyFont.regular, fontSize: fs.sm, color: colors.text2,
        marginTop: 4, marginBottom: 8, lineHeight: 18,
        textAlign: 'center',
    },
    row: {
        paddingVertical: 10,
        borderBottomWidth: 1, borderBottomColor: colors.border,
        flexDirection: 'column',
        alignItems: 'center',
    },
    rowLast: { borderBottomWidth: 0 },
    rowText: {
        fontFamily: displayFont.bold, fontSize: fs.md, letterSpacing: capsLetterSpacing(fs.md), color: colors.text,
        textAlign: 'center',
    },
    rowDesc: {
        fontFamily: bodyFont.regular, fontSize: 12, color: colors.text2, marginTop: 4,
        textAlign: 'center',
    },
    rowWarn: { color: colors.warn },
    rowDanger: { color: colors.danger },
    rowMuted: { color: colors.text2 },

    // Primary action for alerts and confirms: flat orange caps text between hairlines.
    primaryRow: {
        paddingVertical: 12,
        borderTopWidth: 1, borderTopColor: colors.border,
        borderBottomWidth: 1, borderBottomColor: colors.border,
        flexDirection: 'column',
        alignItems: 'center',
    },
    primaryRowText: {
        fontFamily: displayFont.bold, fontSize: fs.md, letterSpacing: capsLetterSpacing(fs.md), color: colors.orange,
        textAlign: 'center',
    },
});
