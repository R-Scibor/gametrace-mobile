import { render, act } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, StyleSheet } from 'react-native';
import { SkeletonBlock, SkeletonPulse, SkeletonRow } from '../Skeleton';
import { DashboardSkeleton, GridSkeleton, StatsSkeleton } from '../skeletons';
import { colors } from '../../theme/colors';
import { motion } from '../../theme/motion';

test('pulse wrapper is a labelled progress indicator that starts inside the pulse range', async () => {
  const { getByTestId, getByLabelText } = await render(<SkeletonPulse><SkeletonRow /></SkeletonPulse>);
  expect(getByTestId('skeleton')).toBeTruthy();
  expect(getByLabelText('ŁADOWANIE...')).toBeTruthy();
  expect(motion.skeleton.low).toBeLessThan(motion.skeleton.high);
  expect(motion.skeleton.high).toBeLessThanOrEqual(0.8);
});

test('does not start pulse loop when OS reduce motion is enabled', async () => {
  const loopSpy = jest.spyOn(Animated, 'loop');
  const rmSpy = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);

  await render(<SkeletonPulse><SkeletonRow /></SkeletonPulse>);
  await act(async () => {});

  expect(loopSpy).not.toHaveBeenCalled();
  loopSpy.mockRestore();
  rmSpy.mockRestore();
});

test('blocks are flat muted shapes with no border', async () => {
  const { toJSON } = await render(<SkeletonBlock width={40} height={20} />);
  const style = StyleSheet.flatten((toJSON() as any).props.style);
  expect(style).toMatchObject({ width: 40, height: 20, backgroundColor: colors.bg3 });
  expect(style.borderWidth).toBeUndefined();
});

test('screen skeletons render', async () => {
  const a = await render(<DashboardSkeleton />);
  expect(a.getByTestId('skeleton')).toBeTruthy();
  const b = await render(<GridSkeleton columns={2} cellWidth={160} cellHeight={220} />);
  expect(b.getByTestId('skeleton')).toBeTruthy();
  const c = await render(<StatsSkeleton />);
  expect(c.getByTestId('skeleton')).toBeTruthy();
});
