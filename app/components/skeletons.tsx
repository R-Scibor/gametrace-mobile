import { View } from 'react-native';
import { SkeletonBlock, SkeletonPulse, SkeletonRow } from './Skeleton';
import { space } from '../theme/typography';

/** Dashboard first load: hero, three tiles, a few recent rows. */
export function DashboardSkeleton() {
    return (
        <SkeletonPulse style={{ paddingHorizontal: space.xl }}>
            <View style={{ flexDirection: 'row', gap: space.md, marginBottom: space.md }}>
                <SkeletonBlock width={84} height={112} />
                <View style={{ flex: 1, gap: space.sm, justifyContent: 'center' }}>
                    <SkeletonBlock width="75%" height={16} />
                    <SkeletonBlock width="40%" height={12} />
                    <SkeletonBlock width="55%" height={28} style={{ marginTop: space.sm }} />
                </View>
            </View>
            <View style={{ flexDirection: 'row', gap: space.sm, marginBottom: space.lg }}>
                <SkeletonBlock height={64} style={{ flex: 1 }} />
                <SkeletonBlock height={64} style={{ flex: 1 }} />
                <SkeletonBlock height={64} style={{ flex: 1 }} />
            </View>
            {[0, 1, 2, 3, 4].map((i) => <SkeletonRow key={i} />)}
        </SkeletonPulse>
    );
}

/** Library first load: a grid of 3:4 covers with two lines. */
export function GridSkeleton({ columns, cellWidth, cellHeight }: { columns: number; cellWidth: number; cellHeight: number }) {
    const rows = 2;
    return (
        <SkeletonPulse>
            {Array.from({ length: rows }, (_, r) => (
                <View key={r} style={{ flexDirection: 'row', marginBottom: space.lg }}>
                    {Array.from({ length: columns }, (_, c) => (
                        <View key={c} style={{ marginHorizontal: 6, width: cellWidth }}>
                            <SkeletonBlock width={cellWidth} height={cellHeight} />
                            <SkeletonBlock width="70%" height={13} style={{ marginTop: space.sm }} />
                            <SkeletonBlock width="40%" height={12} style={{ marginTop: space.xs }} />
                        </View>
                    ))}
                </View>
            ))}
        </SkeletonPulse>
    );
}

/** Stats first load: the total block and a few ranked rows. */
export function StatsSkeleton() {
    return (
        <SkeletonPulse>
            <View style={{ marginTop: space.lg, gap: space.sm }}>
                <SkeletonBlock width="25%" height={12} />
                <SkeletonBlock width="60%" height={44} />
                <SkeletonBlock width="45%" height={12} />
            </View>
            <View style={{ flexDirection: 'row', gap: space.lg, marginTop: space.xl }}>
                <SkeletonBlock height={40} style={{ flex: 1 }} />
                <SkeletonBlock height={40} style={{ flex: 1 }} />
            </View>
            <View style={{ marginTop: space.xl }}>
                {[0, 1, 2, 3, 4].map((i) => <SkeletonRow key={i} coverHeight={40} />)}
            </View>
        </SkeletonPulse>
    );
}
