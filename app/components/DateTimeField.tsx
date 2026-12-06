import { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import DateTimeSheet from './DateTimeSheet';
import i18n from '../i18n';
import { formatFieldDateTime } from '../utils/dateFormat';
import { colors } from '../theme/colors';
import { bodyFont } from '../theme/fonts';
import { common } from '../theme/styles';
import { fs } from '../theme/typography';

type Props = {
    value: Date | null;
    onChange: (d: Date) => void;
    placeholder?: string;
    /** Sheet seed when value is empty. Avoids defaulting an over-long ERROR row to now. */
    emptySeed?: Date | null;
};

export default function DateTimeField({ value, onChange, placeholder, emptySeed }: Props) {
    const { t } = useTranslation('datetime');
    const [open, setOpen] = useState(false);
    const displayPlaceholder = placeholder ?? t('placeholder');

    return (
        <>
            <TouchableOpacity style={common.inputWrapper} onPress={() => setOpen(true)} activeOpacity={0.8}>
                <View style={common.orangeBar} />
                <Text style={[styles.value, !value && styles.placeholder]}>
                    {value ? formatFieldDateTime(value, i18n.language) : displayPlaceholder}
                </Text>
            </TouchableOpacity>
            <DateTimeSheet
                visible={open}
                value={value ?? emptySeed ?? null}
                onConfirm={(d) => { onChange(d); setOpen(false); }}
                onCancel={() => setOpen(false)}
            />
        </>
    );
}

const styles = StyleSheet.create({
    value: {
        flex: 1, paddingHorizontal: 14, paddingVertical: 12,
        fontFamily: bodyFont.regular, fontSize: fs.lg, color: colors.text,
    },
    placeholder: { color: colors.text2 },
});
