import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { colors } from '../theme/colors';
import { displayFont } from '../theme/fonts';
import { fs, capsLetterSpacing, space } from '../theme/typography';

type Props = {
    label: string;
    style?: StyleProp<ViewStyle>;
};

export default function SectionHeader({ label, style }: Props) {
    return (
        <View style={[styles.row, style]}>
            <Text style={styles.label}>{label}</Text>
            <View style={styles.line} />
        </View>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.md },
    label: {
        fontFamily: displayFont.bold,
        fontSize: fs.xs,
        letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.text2,
    },
    line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
});
