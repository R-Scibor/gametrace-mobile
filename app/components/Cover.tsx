import { View, Text, StyleSheet, ImageStyle, StyleProp, ViewStyle, TextStyle } from 'react-native';
import { Image } from 'expo-image';
import { useCoverUri } from '../utils/coverUrl';
import { colors } from '../theme/colors';
import { displayFont } from '../theme/fonts';

type Props = {
    gameId: number | null | undefined;
    fallbackUri: string | null | undefined;
    style?: StyleProp<ImageStyle>;
    placeholderStyle?: StyleProp<ViewStyle>;
    placeholderTextStyle?: StyleProp<TextStyle>;
    placeholderChar?: string;
};

export default function Cover({
    gameId,
    fallbackUri,
    style,
    placeholderStyle,
    placeholderTextStyle,
    placeholderChar,
}: Props) {
    const uri = useCoverUri(gameId, fallbackUri);

    if (uri) {
        return <Image source={{ uri }} style={style} cachePolicy="memory-disk" />;
    }
    return (
        <View style={[style, styles.placeholder, placeholderStyle]}>
            <Text style={[styles.placeholderText, placeholderTextStyle]}>
                {placeholderChar ?? '?'}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    placeholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg3 },
    placeholderText: { fontFamily: displayFont.bold, fontSize: 32, color: colors.text3 },
});
