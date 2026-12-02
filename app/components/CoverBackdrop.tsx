import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useLocalCoversStore } from '../store/localCoversStore';
import { resolveCoverUrl } from '../utils/coverUrl';
import { colors } from '../theme/colors';

type Props = {
    gameId: number | null | undefined;
    fallbackUri: string | null | undefined;
    /** Horizontal overflow so the backdrop reaches the screen edges inside a padded parent. */
    bleed?: number;
    height?: number;
};

/**
 * Subtle blurred cover behind a hero. The image is dimmed and a vertical gradient fades it
 * into the screen background, so text on top keeps its contrast. Renders nothing without a cover.
 */
export default function CoverBackdrop({ gameId, fallbackUri, bleed = 0, height = 300 }: Props) {
    const localUri = useLocalCoversStore((s) => (gameId != null ? s.covers[gameId] : undefined));
    const uri = localUri ?? resolveCoverUrl(fallbackUri);
    if (!uri) return null;

    return (
        <View
            pointerEvents="none"
            testID="cover-backdrop"
            style={[styles.wrap, { height, left: -bleed, right: -bleed }]}
        >
            <Image
                source={{ uri }}
                style={styles.image}
                blurRadius={30}
                contentFit="cover"
                cachePolicy="memory-disk"
            />
            <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
                <Defs>
                    <LinearGradient id="coverFade" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0" stopColor={colors.bg} stopOpacity={0.62} />
                        <Stop offset="0.6" stopColor={colors.bg} stopOpacity={0.82} />
                        <Stop offset="1" stopColor={colors.bg} stopOpacity={1} />
                    </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height="100%" fill="url(#coverFade)" />
            </Svg>
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { position: 'absolute', top: 0, overflow: 'hidden' },
    image: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
});
