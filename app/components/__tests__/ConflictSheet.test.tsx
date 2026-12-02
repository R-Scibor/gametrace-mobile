import { StyleSheet } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import ConflictSheet from '../ConflictSheet';
import { colors } from '../../theme/colors';
import type { ConflictResponse, ConflictingSession } from '../../types/api';

const base: ConflictingSession = {
  id: 99,
  status: 'COMPLETED',
  game_id: 5,
  game: { primary_name: 'Wiedźmin 3', cover_image_url: null },
  start_time: '2026-08-02T18:00:00.000Z',
  end_time: '2026-08-02T20:00:00.000Z',
};

const conflict = (session: ConflictingSession, detail = 'Session overlaps with an existing session'): ConflictResponse => ({
  detail,
  conflicting_session: session,
});

test('editable blocker shows the overlap copy, the game, and an Edit action', async () => {
  const onEdit = jest.fn();
  const { getByText } = await render(<ConflictSheet conflict={conflict(base)} onDismiss={jest.fn()} onEdit={onEdit} />);
  expect(getByText('Nakładające się sesje')).toBeTruthy();
  expect(getByText('Ten przedział nachodzi na inną sesję.')).toBeTruthy();
  expect(getByText('Wiedźmin 3')).toBeTruthy();
  await fireEvent.press(getByText('Edytuj'));
  expect(onEdit).toHaveBeenCalledWith(base);
});

test('the stale writer detail uses the stale copy', async () => {
  const { getByText } = await render(
    <ConflictSheet conflict={conflict(base, 'Session was updated by another writer')} onDismiss={jest.fn()} onEdit={jest.fn()} />,
  );
  expect(getByText('Sesja zmieniona')).toBeTruthy();
});

test('an ongoing blocker has no Edit action and the dismiss action is the flat primary row', async () => {
  const onDismiss = jest.fn();
  const { getByText, queryByText } = await render(
    <ConflictSheet conflict={conflict({ ...base, status: 'ONGOING', end_time: null })} onDismiss={onDismiss} onEdit={jest.fn()} />,
  );
  expect(queryByText('Edytuj')).toBeNull();
  const label = getByText('ROZUMIEM');
  expect(StyleSheet.flatten(label.props.style)).toMatchObject({ color: colors.orange });
  await fireEvent.press(label);
  expect(onDismiss).toHaveBeenCalled();
});
