import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Network from 'expo-network';
import LibraryScreen, { computeGrid } from '../LibraryScreen';
import { getGames } from '../../api/games';
import { formatDuration } from '../../utils/duration';
import { formatShortDate } from '../../utils/dateFormat';
import i18n from '../../i18n';
import { useServerStore } from '../../store/serverStore';
import { useAuthStore } from '../../store/authStore';
import { useEmptyAccountStore } from '../../store/emptyAccountStore';

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('../../api/games', () => ({ getGames: jest.fn() }));

const mockNavigate = jest.fn();
const mockSetParams = jest.fn();
let mockRouteParams: any = undefined;
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate, setParams: mockSetParams }),
  useRoute: () => ({ params: mockRouteParams }),
  // Re-runs (cleanup then callback) whenever the memoized callback's identity
  // changes, matching @react-navigation/core's real useFocusEffect behavior.
  useFocusEffect: (cb: () => void | (() => void)) => {
    const React = require('react');
    React.useEffect(() => cb(), [cb]);
  },
}));

beforeEach(async () => {
  await AsyncStorage.clear();
  useServerStore.setState({ serverUrl: 'https://s.example/api/v1' });
  useAuthStore.setState({ token: 't', user: { discordId: '1', username: 'u' }, isAdmin: false, isAuthenticated: true });
  (getGames as jest.Mock).mockReset();
  (getGames as jest.Mock).mockResolvedValue({ total: 0, items: [] });
  mockNavigate.mockReset();
  mockSetParams.mockReset();
  mockSetParams.mockImplementation((updates: any) => {
    mockRouteParams = { ...mockRouteParams, ...updates };
  });
  mockRouteParams = undefined;
  useEmptyAccountStore.setState({ isEmpty: null });
});

function renderScreen() {
  return render(
    <SafeAreaProvider>
      <LibraryScreen />
    </SafeAreaProvider>
  );
}

describe('computeGrid', () => {
  test('keeps 2 columns across the phone width range', () => {
    expect(computeGrid(320).columns).toBe(2); // small Android
    expect(computeGrid(390).columns).toBe(2); // typical phone
    expect(computeGrid(440).columns).toBe(2); // large phone
  });

  test('adds columns on tablet-width viewports', () => {
    expect(computeGrid(768).columns).toBe(3);
    expect(computeGrid(1024).columns).toBe(5);
  });

  test('cover fills its share of the row width and keeps IGDB aspect', () => {
    const { columns, cellWidth, cellHeight } = computeGrid(390);
    // 390 - 28 padding = 362 available, /2 cols = 181 outer, -12 margin = 169
    expect(cellWidth).toBe(169);
    expect(cellHeight).toBe(Math.round(169 * 362 / 264));
    expect(columns).toBe(2);
  });
});

test('tapping the playtime sort pill refetches sorted by playtime', async () => {
  const { getByText } = await renderScreen();

  await fireEvent.press(getByText('CZAS GRY'));

  await waitFor(() => expect(getGames).toHaveBeenCalledWith(expect.objectContaining({ sort: 'playtime', skip: 0 })));
});

test('arriving with a filter param shows the chip and sorts by playtime', async () => {
  mockRouteParams = { filter: { type: 'genre', value: 'Role-playing (RPG)' } };

  const { getByText } = await renderScreen();

  expect(getByText('Gatunek: Role-playing (RPG)')).toBeTruthy();
  await waitFor(() => expect(getGames).toHaveBeenCalledWith(expect.objectContaining({
    sort: 'playtime',
    filter: { type: 'genre', value: 'Role-playing (RPG)' },
  })));
  expect(mockSetParams).toHaveBeenCalledWith({ filter: undefined });
});

test('dismissing the chip refetches without the filter', async () => {
  mockRouteParams = { filter: { type: 'developer', value: 'FromSoftware' } };

  const { getByLabelText, queryByText } = await renderScreen();
  (getGames as jest.Mock).mockClear();

  await fireEvent.press(getByLabelText('Wyczyść filtr'));

  expect(queryByText('Deweloper: FromSoftware')).toBeNull();
  await waitFor(() => expect(getGames).toHaveBeenCalledWith(expect.objectContaining({ filter: undefined })));
});

test('regression: drill-down filter survives the setParams round-trip', async () => {
  mockRouteParams = { filter: { type: 'genre', value: 'RPG' } };

  const { getByText, rerender } = await renderScreen();

  expect(getByText('Gatunek: RPG')).toBeTruthy();

  // Mirrors what @react-navigation/core does after setParams({ filter: undefined })
  // resolves: route.params?.filter changes X -> undefined, which is what churns
  // the intake callback's identity and re-runs the focus effect's cleanup.
  await rerender(
    <SafeAreaProvider>
      <LibraryScreen />
    </SafeAreaProvider>
  );

  expect(getByText('Gatunek: RPG')).toBeTruthy();
  await waitFor(() => expect(getGames).toHaveBeenLastCalledWith(expect.objectContaining({
    filter: { type: 'genre', value: 'RPG' },
  })));
});

const GAME = {
  id: 1, primary_name: 'Hollow Knight', cover_image_url: null, cover_source: 'EXTERNAL' as const,
  enrichment_status: 'ENRICHED' as const, is_accepted: true, is_ignored: false,
  total_seconds: 13080, last_played: '2026-10-12T18:00:00.000Z',
};

test('offline revisit shows the cached first page with the stale banner', async () => {
  (getGames as jest.Mock).mockResolvedValue({ total: 1, items: [GAME] });
  const first = await renderScreen();
  await waitFor(() => expect(first.getByText('Hollow Knight')).toBeTruthy());
  await waitFor(async () => {
    const keys = await AsyncStorage.getAllKeys();
    expect(keys.some((k) => k.includes('library:tab='))).toBe(true);
  });
  await first.unmount();

  (getGames as jest.Mock).mockRejectedValue(new Error('net'));
  const { getByText } = await renderScreen();

  await waitFor(() => expect(getByText(/Dane offline/)).toBeTruthy());
  expect(getByText('Hollow Knight')).toBeTruthy();
});

test('an empty account sees the sample grid behind a banner', async () => {
  useEmptyAccountStore.setState({ isEmpty: true });
  (getGames as jest.Mock).mockResolvedValue({ total: 0, items: [] });

  const { getByText } = await renderScreen();

  await waitFor(() => expect(getByText('PRZYKŁADOWE DANE')).toBeTruthy());
  expect(getByText("Baldur's Gate 3")).toBeTruthy();
});

test('the header count follows the sample grid, not the live zero total', async () => {
  useEmptyAccountStore.setState({ isEmpty: true });
  (getGames as jest.Mock).mockResolvedValue({ total: 0, items: [] });

  const { getByText, queryByText } = await renderScreen();

  await waitFor(() => expect(getByText('PRZYKŁADOWE DANE')).toBeTruthy());
  // "0 GIER" sitting above eight sample covers contradicts itself
  expect(queryByText('0 GIER')).toBeNull();
  expect(getByText('8 GIER')).toBeTruthy();
});

test('real games always win over the preview', async () => {
  useEmptyAccountStore.setState({ isEmpty: true });
  (getGames as jest.Mock).mockResolvedValue({
    total: 1,
    items: [{
      id: 9, primary_name: 'Hollow Knight', cover_image_url: null, cover_source: 'EXTERNAL',
      enrichment_status: 'ENRICHED', is_ignored: false, is_accepted: true,
      total_seconds: 3600, last_played: new Date().toISOString(),
    }],
  });

  const { getByText, queryByText } = await renderScreen();

  await waitFor(() => expect(getByText('Hollow Knight')).toBeTruthy());
  expect(queryByText('PRZYKŁADOWE DANE')).toBeNull();
  expect(queryByText("Baldur's Gate 3")).toBeNull();
});

test('an undetermined flag suppresses the preview', async () => {
  useEmptyAccountStore.setState({ isEmpty: null });
  (getGames as jest.Mock).mockResolvedValue({ total: 0, items: [] });

  const { queryByText } = await renderScreen();

  await waitFor(() => expect(queryByText('PRZYKŁADOWE DANE')).toBeNull());
});

test('typing a search query hides the preview', async () => {
  useEmptyAccountStore.setState({ isEmpty: true });
  (getGames as jest.Mock).mockResolvedValue({ total: 0, items: [] });

  const { getByText, getByPlaceholderText, queryByText } = await renderScreen();

  await waitFor(() => expect(getByText('PRZYKŁADOWE DANE')).toBeTruthy());

  await fireEvent.changeText(getByPlaceholderText('Szukaj gry...'), 'zelda');

  await waitFor(() => expect(queryByText('PRZYKŁADOWE DANE')).toBeNull());
  expect(queryByText("Baldur's Gate 3")).toBeNull();
});

test('review tab with a search that matches nothing shows the no-results message', async () => {
  useEmptyAccountStore.setState({ isEmpty: false });
  const { getByText, getByPlaceholderText, queryByText } = await renderScreen();

  await fireEvent.press(getByText('SPRAWDŹ'));
  await waitFor(() => expect(getByText('Żadna gra nie czeka na sprawdzenie.')).toBeTruthy());

  await fireEvent.changeText(getByPlaceholderText('Szukaj gry...'), 'zzzz');

  await waitFor(() => expect(getByText('Brak gier pasujących do wyszukiwania')).toBeTruthy());
  expect(queryByText('Żadna gra nie czeka na sprawdzenie.')).toBeNull();
});

test('first load with no cached data shows placeholders', async () => {
  (getGames as jest.Mock).mockReturnValue(new Promise(() => {}));
  const { getByTestId } = await renderScreen();
  expect(getByTestId('skeleton')).toBeTruthy();
});

test('pressing a sample cell during preview does not navigate to GameDetail', async () => {
  useEmptyAccountStore.setState({ isEmpty: true });
  (getGames as jest.Mock).mockResolvedValue({ total: 0, items: [] });

  const { getByText } = await renderScreen();

  await waitFor(() => expect(getByText("Baldur's Gate 3")).toBeTruthy());
  await fireEvent.press(getByText("Baldur's Gate 3"));

  expect(mockNavigate).not.toHaveBeenCalledWith('GameDetail', expect.anything());
});

test('review tab calls getGames with status NEEDS_REVIEW and shows description', async () => {
  const { getByText } = await renderScreen();
  (getGames as jest.Mock).mockClear();

  await fireEvent.press(getByText('SPRAWDŹ'));

  await waitFor(() => expect(getGames).toHaveBeenCalledWith(expect.objectContaining({
    status: 'NEEDS_REVIEW',
    skip: 0,
  })));
  expect(getByText(/Te gry zostały dopasowane automatycznie/)).toBeTruthy();
});

test('tapping active sort pill toggles order and tapping another pill resets order', async () => {
  const { getByText } = await renderScreen();
  (getGames as jest.Mock).mockClear();

  // name defaults to asc, so tapping active NAZWA toggles to desc
  await fireEvent.press(getByText('NAZWA'));
  await waitFor(() => expect(getGames).toHaveBeenCalledWith(expect.objectContaining({
    sort: 'name',
    order: 'desc',
  })));

  (getGames as jest.Mock).mockClear();
  await fireEvent.press(getByText('CZAS GRY'));
  await waitFor(() => expect(getGames).toHaveBeenCalledWith(expect.objectContaining({
    sort: 'playtime',
  })));
  const lastCallArg = (getGames as jest.Mock).mock.calls.at(-1)?.[0];
  expect('order' in lastCallArg).toBe(false);
});

test('cells render the playtime and the last-played date text', async () => {
  (getGames as jest.Mock).mockResolvedValue({ total: 1, items: [GAME] });

  const { getByText } = await renderScreen();
  const playtime = formatDuration(GAME.total_seconds);
  const lastPlayed = formatShortDate(GAME.last_played!, i18n.language);

  await waitFor(() => expect(getByText('Hollow Knight')).toBeTruthy());
  expect(getByText(playtime)).toBeTruthy();
  expect(lastPlayed).toBeTruthy();
  expect(getByText(lastPlayed!)).toBeTruthy();
});

test('the count line uses the right Polish plural form', async () => {
  (getGames as jest.Mock).mockResolvedValue({ total: 1, items: [GAME] });
  const { findByText } = await renderScreen();
  expect(await findByText('1 GRA')).toBeTruthy();
});

test('first fetch failure with no cache shows ErrorBanner with retry and hides empty-state copy', async () => {
  (getGames as jest.Mock)
    .mockRejectedValueOnce(new Error('net'))
    .mockResolvedValueOnce({ total: 1, items: [GAME] });

  const { getByText, queryByText } = await renderScreen();

  await waitFor(() => expect(getByText('BŁĄD POŁĄCZENIA')).toBeTruthy());
  expect(getByText('GAMETRACE')).toBeTruthy();
  expect(getByText('Biblioteka')).toBeTruthy();
  expect(getByText('Nie udało się pobrać danych. Sprawdź połączenie.')).toBeTruthy();
  expect(getByText('SPRÓBUJ PONOWNIE')).toBeTruthy();
  expect(queryByText('Brak gier do wyświetlenia')).toBeNull();

  await fireEvent.press(getByText('SPRÓBUJ PONOWNIE'));

  await waitFor(() => expect(getByText('Hollow Knight')).toBeTruthy());
  expect(getGames).toHaveBeenCalledTimes(2);
  expect(queryByText('BŁĄD POŁĄCZENIA')).toBeNull();
});

test('auto-retries on reconnect after first-load error without pressing TRY AGAIN', async () => {
  let networkListener: ((event: Network.NetworkStateEvent) => void) | null = null;
  (Network.getNetworkStateAsync as jest.Mock).mockResolvedValueOnce({
    isConnected: false,
    isInternetReachable: false,
  });
  (Network.addNetworkStateListener as jest.Mock).mockImplementationOnce((cb) => {
    networkListener = cb;
    return { remove: jest.fn() };
  });
  (getGames as jest.Mock)
    .mockRejectedValueOnce(new Error('net'))
    .mockResolvedValueOnce({ total: 1, items: [GAME] });

  const { getByText, queryByText } = await renderScreen();

  await waitFor(() => expect(getByText('BŁĄD POŁĄCZENIA')).toBeTruthy());
  expect(getByText('SPRÓBUJ PONOWNIE')).toBeTruthy();

  await act(async () => {
    networkListener?.({ isConnected: true, isInternetReachable: true });
  });

  await waitFor(() => expect(getByText('Hollow Knight')).toBeTruthy());
  expect(getGames).toHaveBeenCalledTimes(2);
  expect(queryByText('BŁĄD POŁĄCZENIA')).toBeNull();
});
