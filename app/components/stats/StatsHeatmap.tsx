import { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { HeatmapResponse } from '../../types/api';
import { colors } from '../../theme/colors';
import { displayFont } from '../../theme/fonts';
import { fs, capsLetterSpacing, space } from '../../theme/typography';
import { common } from '../../theme/styles';
import { NightIcon, MorningIcon, AfternoonIcon, EveningIcon } from '../icons/TimeIcons';
import { formatHours } from '../../utils/statsFormat';

// Even 6h time-of-day buckets; `start` is the first hour each covers.
const HEAT_BUCKETS = [
    { key: 'night', start: 0, Icon: NightIcon },
    { key: 'morning', start: 6, Icon: MorningIcon },
    { key: 'afternoon', start: 12, Icon: AfternoonIcon },
    { key: 'evening', start: 18, Icon: EveningIcon },
] as const;

/**
 * 7 day-rows × 4 time-of-day buckets. Tapping a cell shows its slot + hours in a
 * readout above the grid; defaults to the peak cell so it always reads something.
 */
export function StatsHeatmap({ data }: { data: HeatmapResponse | null }) {
    const { t } = useTranslation('stats');
    const [selected, setSelected] = useState<{ dow: number; b: number } | null>(null);

    const grid: number[][] = Array.from({ length: 7 }, () => [0, 0, 0, 0]);
    if (data) {
        for (const c of data.cells) {
            grid[c.dow][Math.floor(c.hour / 6)] += c.seconds;
        }
    }
    let max = 0;
    let peak = { dow: 0, b: 0 };
    for (let d = 0; d < 7; d++) {
        for (let b = 0; b < 4; b++) {
            if (grid[d][b] > max) { max = grid[d][b]; peak = { dow: d, b }; }
        }
    }

    if (!data || max === 0) {
        return <Text style={common.stateText}>{t('empty.data')}</Text>;
    }

    const sel = selected ?? peak;

    return (
        <View style={styles.heatmap}>
            <View style={styles.heatReadout}>
                <Text style={styles.heatReadoutSlot} numberOfLines={1}>
                    {t('heat.readout', { day: t(`dow.full.${sel.dow}`), bucket: t(`heat.${HEAT_BUCKETS[sel.b].key}`) })}
                </Text>
                <Text style={styles.heatReadoutValue}>{formatHours(grid[sel.dow][sel.b])}</Text>
            </View>
            <View style={styles.heatHeaderRow}>
                <View style={styles.heatDowSpacer} />
                <View style={styles.heatCells}>
                    {HEAT_BUCKETS.map((bk) => (
                        <View key={bk.key} style={styles.heatColIcon}>
                            <bk.Icon color={colors.text2} size={16} />
                        </View>
                    ))}
                </View>
            </View>
            {[0, 1, 2, 3, 4, 5, 6].map((dow) => (
                <View key={dow} style={styles.heatRow}>
                    <Text style={styles.heatDow}>{t(`dow.short.${dow}`)}</Text>
                    <View style={styles.heatCells}>
                        {HEAT_BUCKETS.map((bk, b) => {
                            const seconds = grid[dow][b];
                            const intensity = seconds / max;
                            const isSel = sel.dow === dow && sel.b === b;
                            return (
                                <TouchableOpacity
                                    key={bk.key}
                                    activeOpacity={0.8}
                                    onPress={() => setSelected({ dow, b })}
                                    style={[
                                        styles.heatCell,
                                        { backgroundColor: seconds === 0 ? colors.bg3 : `rgba(255, 122, 26, ${0.15 + intensity * 0.85})` },
                                        isSel && styles.heatCellSelected,
                                    ]}
                                />
                            );
                        })}
                    </View>
                </View>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    heatmap: {
        paddingBottom: space.md,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
    },
    heatReadout: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline',
        marginBottom: 12,
    },
    heatReadoutSlot: {
        flex: 1, fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: 0,
        color: colors.text2,
    },
    heatReadoutValue: {
        fontFamily: displayFont.bold, fontSize: fs.lg, letterSpacing: -0.3,
        color: colors.orange, marginLeft: space.sm,
    },
    heatHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
    heatDowSpacer: { width: 36 },
    heatColIcon: { flex: 1, alignItems: 'center' },
    heatRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 3 },
    heatDow: {
        width: 36,
        fontFamily: displayFont.bold, fontSize: fs.xs, letterSpacing: capsLetterSpacing(fs.xs),
        color: colors.text2,
    },
    heatCells: { flex: 1, flexDirection: 'row', gap: 3 },
    heatCell: { flex: 1, height: 28, borderRadius: 2 },
    heatCellSelected: { borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.9)' },
});
