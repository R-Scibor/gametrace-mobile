import { Text } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import FadeChip from '../FadeChip';
import PressableScale from '../PressableScale';
import { motion } from '../../theme/motion';
import { refreshColors } from '../../theme/styles';
import { colors } from '../../theme/colors';

test('motion tokens are short and native driven', () => {
  expect(motion.fade).toBeLessThanOrEqual(240);
  expect(motion.pressIn).toBeLessThan(motion.pressOut);
  expect(motion.pressScale).toBeGreaterThanOrEqual(0.97);
  expect(motion.spring.useNativeDriver).toBe(true);
});

test('refresh colors are orange with a dark spinner background', () => {
  expect(refreshColors.tintColor).toBe(colors.orange);
  expect(refreshColors.colors).toEqual([colors.orange]);
  expect(refreshColors.progressBackgroundColor).toBe(colors.bg3);
});

test('FadeChip exposes one accessible label, the selected state, and fires onPress', async () => {
  const onPress = jest.fn();
  const { getByText, getByRole } = await render(<FadeChip label="30 DNI" active onPress={onPress} accessibilityRole="button" />);
  expect(getByText('30 DNI')).toBeTruthy();
  expect(getByRole('button', { selected: true })).toBeTruthy();
  await fireEvent.press(getByText('30 DNI'));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('PressableScale keeps press, testID and disabled behaviour', async () => {
  const onPress = jest.fn();
  const { getByTestId, rerender } = await render(
    <PressableScale testID="row" onPress={onPress}><Text>x</Text></PressableScale>,
  );
  await fireEvent.press(getByTestId('row'));
  expect(onPress).toHaveBeenCalledTimes(1);
  await rerender(<PressableScale testID="row" onPress={onPress} disabled><Text>x</Text></PressableScale>);
  await fireEvent.press(getByTestId('row'));
  expect(onPress).toHaveBeenCalledTimes(1);
});
