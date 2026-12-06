import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors } from '../../theme/colors';
import { bodyFont } from '../../theme/fonts';
import { fs, space } from '../../theme/typography';
import { common } from '../../theme/styles';
import PressableScale from '../PressableScale';
import { formatHoursShort } from '../../utils/statsFormat';

export type BreakdownItem = { label: string; seconds: number };

export function BreakdownBar({
    label,
    seconds,
    max,
    onPress,
    disabled,
}: {
    label: string;
    seconds: number;
    max: number;
    onPress?: () => void;
    disabled?: boolean;
}) {
    const widthPct = max > 0 ? (seconds / max) * 100 : 0;
    const body = (
        <View style={styles.breakdown}>
            <View style={styles.breakdownHeader}>
                <Text style={styles.breakdownLabel} numberOfLines={1}>{label}</Text>
                <Text style={styles.breakdownValue}>{formatHoursShort(seconds)}</Text>
            </View>
            <View style={styles.breakdownTrack}>
                <View style={[styles.breakdownFill, { width: `${widthPct}%` }]} />
            </View>
        </View>
    );
    return onPress ? <PressableScale disabled={disabled} onPress={onPress}>{body}</PressableScale> : body;
}

/**
 * Ranked hour bars for overlapping tags (genres/themes). Each session counts
 * toward every tag on its game, so bars scale to the top tag ("most-played").
 */
export function BreakdownList({
    items,
    onItemPress,
    disabled,
    topN = 5,
}: {
    items: BreakdownItem[] | null;
    onItemPress?: (label: string) => void;
    disabled?: boolean;
    topN?: number;
}) {
    const { t } = useTranslation('stats');
    if (!items) {
        return <Text style={common.stateText}>-</Text>;
    }
    if (items.length === 0) {
        return <Text style={common.stateText}>{t('empty.data')}</Text>;
    }

    const top = [...items].sort((a, b) => b.seconds - a.seconds).slice(0, topN);
    const max = top.length > 0 ? top[0].seconds : 0;

    return (
        <>
            {top.map((item) => (
                <BreakdownBar
                    key={item.label}
                    label={item.label}
                    seconds={item.seconds}
                    max={max}
                    disabled={disabled}
                    onPress={onItemPress ? () => onItemPress(item.label) : undefined}
                />
            ))}
        </>
    );
}

const styles = StyleSheet.create({
    breakdown: { marginBottom: 10 },
    breakdownHeader: {
        flexDirection: 'row', justifyContent: 'space-between',
        alignItems: 'baseline', marginBottom: 4,
    },
    breakdownLabel: {
        flex: 1, fontFamily: bodyFont.medium, fontSize: fs.md, color: colors.text,
    },
    breakdownValue: {
        fontFamily: bodyFont.medium, fontSize: fs.sm, color: colors.text2,
        marginLeft: space.sm,
    },
    breakdownTrack: {
        height: 4, backgroundColor: colors.bg3, borderRadius: 2, overflow: 'hidden',
    },
    breakdownFill: { height: '100%', backgroundColor: colors.orange },
});
