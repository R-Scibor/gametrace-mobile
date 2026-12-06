import React from 'react';
import { StyleSheet } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import RecentSessionRow from '../RecentSessionRow';
import { ROW_MIN } from '../../utils/dashboardLayout';
import { colors } from '../../theme/colors';
import { fs, capsLetterSpacing } from '../../theme/typography';
import type { Session } from '../../types/api';

const baseSession: Session = {
  id: 1,
  game_id: 5,
  game: { id: 5, primary_name: 'Hollow Knight', cover_image_url: null },
  start_time: '2026-10-12T18:00:00.000Z',
  end_time: '2026-10-12T19:15:00.000Z',
  duration_seconds: 4500,
  status: 'COMPLETED',
  source: 'BOT',
  notes: null,
  created_at: '2026-10-12T19:15:00.000Z',
};

test('uses ROW_MIN height by default, stays flat, and applies custom rowHeight', async () => {
  const { getByTestId, getByText, queryByTestId, rerender } = await render(
    <RecentSessionRow session={baseSession} />,
  );
  expect(StyleSheet.flatten(getByTestId('recentSessionRow').props.style)).toMatchObject({
    height: ROW_MIN,
    backgroundColor: 'transparent',
  });
  expect(StyleSheet.flatten(getByTestId('recentSessionRow').props.style).borderWidth).toBeUndefined();
  expect(StyleSheet.flatten(getByText('Hollow Knight').props.style)).toMatchObject({ fontSize: fs.lg });
  expect(StyleSheet.flatten(getByText('1h 15m').props.style)).toMatchObject({ fontSize: fs.lg });
  expect(queryByTestId('sessionDivider')).toBeNull();

  await rerender(<RecentSessionRow session={baseSession} rowHeight={70} showDivider />);
  expect(StyleSheet.flatten(getByTestId('recentSessionRow').props.style)).toMatchObject({
    height: 70,
  });
  expect(getByTestId('sessionDivider')).toBeTruthy();
  expect(StyleSheet.flatten(getByTestId('sessionDivider').props.style)).toMatchObject({
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  });
});

test('renders error badge and a left accent for ERROR sessions', async () => {
  const errorSession: Session = {
    ...baseSession,
    id: 2,
    status: 'ERROR',
    duration_seconds: null,
    source: 'MANUAL',
  };
  const onPress = jest.fn();
  const { getByTestId, getByText } = await render(
    <RecentSessionRow session={errorSession} rowHeight={64} onPress={onPress} />,
  );

  const row = getByTestId('recentSessionRow');
  expect(StyleSheet.flatten(row.props.style)).toMatchObject({
    height: 64,
    backgroundColor: 'transparent',
  });
  expect(StyleSheet.flatten(row.props.style).borderWidth).toBeUndefined();

  const badge = getByText('BŁĄD');
  expect(StyleSheet.flatten(badge.props.style)).toMatchObject({
    fontSize: fs.xs,
    letterSpacing: capsLetterSpacing(fs.xs),
    color: colors.warn,
  });

  const sourceLabel = getByText('RĘCZNA');
  expect(StyleSheet.flatten(sourceLabel.props.style)).toMatchObject({
    fontSize: fs.xs,
    letterSpacing: capsLetterSpacing(fs.xs),
    color: colors.text2,
  });

  await fireEvent.press(row);
  expect(onPress).toHaveBeenCalledTimes(1);
});
