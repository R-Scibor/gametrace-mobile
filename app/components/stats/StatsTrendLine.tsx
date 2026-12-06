import { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { TrendBucket, TrendGranularity } from '../../types/api';
import { colors } from '../../theme/colors';
import { displayFont } from '../../theme/fonts';
import { fs, space } from '../../theme/typography';
import i18n from '../../i18n';
import { formatBucketLabel, formatHours } from '../../utils/statsFormat';

const TREND_H = 140;
const TREND_PAD_TOP = 14;
const TREND_PAD_BOTTOM = 10;
const TREND_PAD_X = 10;
const TREND_BASE = TREND_H - TREND_PAD_BOTTOM;
const TREND_PLOT = TREND_H - TREND_PAD_TOP - TREND_PAD_BOTTOM;
const TREND_MIN_SPACING = 30;

export function StatsTrendLine({
    buckets,
    granularity,
    max,
}: {
    buckets: TrendBucket[];
    granularity: TrendGranularity;
    max: number;
}) {
    const { width } = useWindowDimensions();
    const trendW = Math.max(0, width - space.xl * 2);
    const trendPlotW = Math.max(0, trendW - TREND_PAD_X * 2);
    const [selected, setSelected] = useState<number | null>(null);
    const scrollRef = useRef<ScrollView>(null);

    const n = buckets.length;
    const fitSpacing = n > 1 ? trendPlotW / (n - 1) : 0;
    const spacing = Math.max(TREND_MIN_SPACING, fitSpacing);
    const chartW = Math.max(trendW, TREND_PAD_X * 2 + (n - 1) * spacing);

    // Land on the most recent bucket first.
    useEffect(() => {
        scrollRef.current?.scrollToEnd({ animated: false });
    }, [chartW]);

    if (n === 0 || max === 0) return null;

    const points = buckets.map((b, i) => ({
        x: TREND_PAD_X + i * spacing,
        y: TREND_PAD_TOP + (1 - b.total_seconds / max) * TREND_PLOT,
    }));
    const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

    const sel = selected ?? n - 1;
    const selBucket = buckets[sel];
    const selPoint = points[sel];

    return (
        <View>
            <View style={styles.trendReadout}>
                <Text style={styles.trendReadoutDate}>{formatBucketLabel(granularity, selBucket.bucket_start, i18n.language)}</Text>
                <Text style={styles.trendReadoutValue}>{formatHours(selBucket.total_seconds)}</Text>
            </View>
            <ScrollView ref={scrollRef} horizontal showsHorizontalScrollIndicator={false} style={{ width: trendW }}>
                <Svg width={chartW} height={TREND_H}>
                    <Path d={linePath} stroke={colors.orange} strokeWidth={10} opacity={0.07} fill="none" strokeLinejoin="round" strokeLinecap="round" />
                    <Path d={linePath} stroke={colors.orange} strokeWidth={6} opacity={0.13} fill="none" strokeLinejoin="round" strokeLinecap="round" />
                    <Path d={linePath} stroke={colors.orange} strokeWidth={3.5} opacity={0.35} fill="none" strokeLinejoin="round" strokeLinecap="round" />
                    <Path d={linePath} stroke={colors.orange} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
                    <Path d={linePath} stroke="#ffd9b3" strokeWidth={1} opacity={0.9} fill="none" strokeLinejoin="round" strokeLinecap="round" />
                    <Line
                        x1={selPoint.x} y1={0} x2={selPoint.x} y2={TREND_BASE}
                        stroke={colors.orange} strokeWidth={1} strokeDasharray="2 3" opacity={0.5}
                    />
                    <Circle cx={selPoint.x} cy={selPoint.y} r={8} fill={colors.orange} opacity={0.3} />
                    {points.map((p, i) => (
                        <Circle key={`pt${i}`} cx={p.x} cy={p.y} r={i === sel ? 3.5 : 2} fill="#ffe2c2" />
                    ))}
                    {points.map((p, i) => (
                        <Rect
                            key={`hit-${i}`}
                            x={p.x - spacing / 2} y={0} width={spacing} height={TREND_H}
                            fill="transparent"
                            onPress={() => setSelected(i)}
                        />
                    ))}
                </Svg>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    trendReadout: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline',
        marginBottom: 8,
    },
    trendReadoutDate: {
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: 0, color: colors.text2,
    },
    trendReadoutValue: {
        fontFamily: displayFont.bold, fontSize: fs.lg, letterSpacing: -0.3, color: colors.orange,
    },
});
