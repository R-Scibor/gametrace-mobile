jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

jest.mock('../../api/sessions', () => ({
  getTrashedSessions: jest.fn(),
  restoreSession: jest.fn(),
  hardDeleteSession: jest.fn(),
}));

const mockGoBack = jest.fn();
const mockNavigate = jest.fn();

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: mockGoBack, navigate: mockNavigate }),
}));

import { render, fireEvent, waitFor } from '@testing-library/react-native';
import TrashScreen from '../TrashScreen';
import { getTrashedSessions, restoreSession } from '../../api/sessions';
import type { TrashedSession } from '../../types/api';

const list = getTrashedSessions as jest.Mock;
const restore = restoreSession as jest.Mock;

const trashed: TrashedSession = {
  id: 10,
  game_id: 8,
  game: { id: 8, primary_name: 'Hades', cover_image_url: null },
  start_time: '2026-08-01T16:00:00.000Z',
  end_time: '2026-08-01T17:00:00.000Z',
  duration_seconds: 3600,
  status: 'COMPLETED',
  source: 'MANUAL',
  notes: null,
  created_at: '2026-08-01T17:00:00.000Z',
  purges_at: '2026-08-08T17:00:00.000Z',
};


const inDays = (d: number) => new Date(Date.now() + d * 86400000 - 3600000).toISOString();

beforeEach(() => {
  mockGoBack.mockReset();
  list.mockReset();
  restore.mockReset();
});

test('purge countdown uses the Polish plural-safe label and tomorrow wording', async () => {
  list.mockResolvedValue([
    { ...trashed, id: 1, purges_at: inDays(1) },
    { ...trashed, id: 2, game: { ...trashed.game, primary_name: 'Celeste' }, purges_at: inDays(4) },
  ]);
  const { getByText } = await render(<TrashScreen />);
  await waitFor(() => expect(getByText('usuwane jutro')).toBeTruthy());
  expect(getByText('usuwane za 4 dni')).toBeTruthy();
});

test('back header calls goBack and the empty state shows when nothing is trashed', async () => {
  list.mockResolvedValue([]);
  const { getByText } = await render(<TrashScreen />);
  await waitFor(() => expect(getByText('Kosz jest pusty')).toBeTruthy());
  await fireEvent.press(getByText('WSTECZ'));
  expect(mockGoBack).toHaveBeenCalled();
});
