import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { colors } from '../theme/colors';
import { displayFont } from '../theme/fonts';
import { fs, capsLetterSpacing, space } from '../theme/typography';

// Logo + GameTrace wordmark + tagline + rule. The tagline differs per screen
// (setup form vs. first-run welcome), so it comes in as a prop.
export default function Wordmark({ tagline }: { tagline: string }) {
    return (
        <View style={styles.wordmark}>
            <Image
                source={require('../../assets/splash-icon.png')}
                style={styles.logo}
                contentFit="contain"
            />
            <Text style={styles.title}>
                Game<Text style={styles.titleAccent}>Trace</Text>
            </Text>
            <Text style={styles.tagline}>{tagline}</Text>
            <View style={styles.rule} />
        </View>
    );
}

const styles = StyleSheet.create({
    wordmark: { alignItems: 'center', marginBottom: space.xl },
    logo: { width: 168, height: 168 },
    title: { fontFamily: displayFont.bold, fontSize: 38, letterSpacing: -1, color: colors.text, lineHeight: 38 },
    titleAccent: { color: colors.orange },
    tagline: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.text2, marginTop: space.sm,
    },
    rule: { width: 40, height: 1, backgroundColor: colors.orange, marginTop: space.lg },
});
