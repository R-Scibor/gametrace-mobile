import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Network from 'expo-network';
import StatsScreen from '../StatsScreen';
import { useServerStore } from '../../store/serverStore';
import { useAuthStore } from '../../store/authStore';
import { useEmptyAccountStore } from '../../store/emptyAccountStore';

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
  useFocusEffect: (cb: () => void | (() => void)) => {
    const React = require('react');
    React.useEffect(() => cb(), [cb]);
  },
}));

jest.mock('../../api/stats', () => ({
  getStatsSummary: jest.fn(),
  getHeatmap: jest.fn(),
  getTrend: jest.fn(),
  getGenres: jest.fn(),
  getThemes: jest.fn(),
  getReleaseYears: jest.fn(),
  getCompanies: jest.fn(),
}));

import {
  getStatsSummary, getHeatmap, getTrend, getGenres, getThemes, getReleaseYears, getCompanies,
} from '../../api/stats';

beforeEach(async () => {
  await AsyncStorage.clear();
  useServerStore.setState({ serverUrl: 'https://s.example/api/v1' });
  useAuthStore.setState({ token: 't', user: { discordId: '1', username: 'u' }, isAdmin: false, isAuthenticated: true });
  mockNavigate.mockReset();
  useEmptyAccountStore.setState({ isEmpty: null });
  (getStatsSummary as jest.Mock).mockResolvedValue({
    days: 7, window_start: null, window_end: '', total_seconds: 0, previous_total_seconds: 0,
    avg_session_seconds: 0, longest_session_seconds: 0, longest_session_game_id: null,
    longest_session_game_name: null, new_games_count: 0, per_game: [], pending_errors: [],
  });
  (getHeatmap as jest.Mock).mockResolvedValue({ days: 7, cells: [] });
  (getTrend as jest.Mock).mockResolvedValue({ granularity: 'day', buckets: [] });
  (getGenres as jest.Mock).mockResolvedValue({ items: [{ genre: 'Adventure', total_seconds: 3600 }] });
  (getThemes as jest.Mock).mockResolvedValue({ items: [] });
  (getReleaseYears as jest.Mock).mockResolvedValue({ items: [] });
  (getCompanies as jest.Mock).mockResolvedValue({ items: [] });
});

function renderScreen() {
  return render(
    <SafeAreaProvider>
      <StatsScreen />
    </SafeAreaProvider>
  );
}

test('first load with no cached data shows placeholders, then the real numbers', async () => {
  let resolve!: (v: unknown) => void;
  (getStatsSummary as jest.Mock).mockReturnValue(new Promise((r) => { resolve = r; }));
  const { getByTestId, queryByTestId } = await renderScreen();
  expect(getByTestId('skeleton')).toBeTruthy();
  await act(async () => {
    resolve({
      days: 7, total_seconds: 3600, previous_total_seconds: 0, avg_session_seconds: 1800, new_games_count: 1,
      longest_session_seconds: 0, longest_session_game_id: null, longest_session_game_name: null, per_game: [],
    });
  });
  await waitFor(() => expect(queryByTestId('skeleton')).toBeNull());
});

test('tapping a genre bar drills into the Library filtered by that genre', async () => {
  const { getByText } = await renderScreen();

  await fireEvent.press(getByText('Adventure'));

  expect(mockNavigate).toHaveBeenCalledWith('Main', {
    screen: 'Library',
    params: { screen: 'LibraryList', params: { filter: { type: 'genre', value: 'Adventure' } }, pop: true },
  });
});

test('tapping a top-games row opens that game detail', async () => {
  (getStatsSummary as jest.Mock).mockResolvedValue({
    days: 7, window_start: null, window_end: '', total_seconds: 3600, previous_total_seconds: 0,
    avg_session_seconds: 3600, longest_session_seconds: 0, longest_session_game_id: null,
    longest_session_game_name: null, new_games_count: 1, pending_errors: [],
    per_game: [{ game_id: 42, game_name: 'Hollow Knight', cover_image_url: '/covers/42.png', total_seconds: 3600 }],
  });

  const { getByText } = await renderScreen();

  await fireEvent.press(getByText('Hollow Knight'));

  expect(mockNavigate).toHaveBeenCalledWith('Library', {
    state: {
      routes: [
        { name: 'LibraryList' },
        {
          name: 'GameDetail',
          params: {
            gameId: 42, gameName: 'Hollow Knight', coverImageUrl: '/covers/42.png', fromTab: 'Stats',
          },
        },
      ],
      index: 1,
    },
  });
});

test('tapping the longest-session record card opens that game detail', async () => {
  (getStatsSummary as jest.Mock).mockResolvedValue({
    days: 7, window_start: null, window_end: '', total_seconds: 7200, previous_total_seconds: 0,
    avg_session_seconds: 3600, longest_session_seconds: 7200, longest_session_game_id: 7,
    longest_session_game_name: 'Celeste', new_games_count: 1, pending_errors: [],
    per_game: [{ game_id: 7, game_name: 'Celeste', cover_image_url: '/covers/7.png', total_seconds: 7200 }],
  });

  const { getByText } = await renderScreen();

  await fireEvent.press(getByText('REKORD: NAJDŁUŻSZA SESJA'));

  expect(mockNavigate).toHaveBeenCalledWith('Library', {
    state: {
      routes: [
        { name: 'LibraryList' },
        {
          name: 'GameDetail',
          params: {
            gameId: 7, gameName: 'Celeste', coverImageUrl: '/covers/7.png', fromTab: 'Stats',
          },
        },
      ],
      index: 1,
    },
  });
});

function mockAllStatsRejected() {
  const err = new Error('net');
  (getStatsSummary as jest.Mock).mockRejectedValue(err);
  (getHeatmap as jest.Mock).mockRejectedValue(err);
  (getTrend as jest.Mock).mockRejectedValue(err);
  (getGenres as jest.Mock).mockRejectedValue(err);
  (getThemes as jest.Mock).mockRejectedValue(err);
  (getReleaseYears as jest.Mock).mockRejectedValue(err);
  (getCompanies as jest.Mock).mockRejectedValue(err);
}

test('offline revisit shows cached stats with the stale banner', async () => {
  const first = await renderScreen();
  await waitFor(() => expect(first.getByText('Adventure')).toBeTruthy());
  await waitFor(async () => {
    const keys = await AsyncStorage.getAllKeys();
    expect(keys.some((k) => k.includes('stats-breakdown'))).toBe(true);
  });
  await first.unmount();

  mockAllStatsRejected();
  const { getByText } = await renderScreen();

  await waitFor(() => expect(getByText(/Dane offline/)).toBeTruthy());
  expect(getByText('Adventure')).toBeTruthy(); // cached genre bar still renders
});

test('shows both banners when one group is cached-stale and another never loaded', async () => {
  (getCompanies as jest.Mock).mockRejectedValue(new Error('net')); // companies never snapshot
  const first = await renderScreen();
  await waitFor(() => expect(first.getByText('Adventure')).toBeTruthy());
  await waitFor(async () => {
    const keys = await AsyncStorage.getAllKeys();
    expect(keys.some((k) => k.includes('stats-breakdown'))).toBe(true);
  });
  await first.unmount();

  mockAllStatsRejected();
  const { getByText } = await renderScreen();

  await waitFor(() => expect(getByText(/Dane offline/)).toBeTruthy());
  expect(getByText('Nie udało się pobrać statystyk.')).toBeTruthy();
});

test('period change does not show the previous period payload under the new label', async () => {
  const first = await renderScreen();
  await waitFor(() => expect(first.getByText('Adventure')).toBeTruthy());
  await first.unmount();

  mockAllStatsRejected();
  const { getByText, queryByText } = await renderScreen();
  await waitFor(() => expect(getByText(/Dane offline/)).toBeTruthy());

  await fireEvent.press(getByText('30 DNI')); // days=30 — a key never cached

  await waitFor(() => expect(queryByText('Adventure')).toBeNull());
});

test('an empty account sees sample stats captioned with the sample window', async () => {
  useEmptyAccountStore.setState({ isEmpty: true });

  const { getByText } = await renderScreen();

  await waitFor(() => expect(getByText('PRZYKŁADOWE DANE')).toBeTruthy());
  expect(getByText('RPG')).toBeTruthy();          // sample genre, not the mocked 'Adventure'
  expect(getByText('90 DNI')).toBeTruthy();       // sample window pill
});

test('sample rows never navigate', async () => {
  useEmptyAccountStore.setState({ isEmpty: true });

  const { getByText } = await renderScreen();
  await waitFor(() => expect(getByText('RPG')).toBeTruthy());

  await fireEvent.press(getByText('RPG'));

  expect(mockNavigate).not.toHaveBeenCalled();
});

test('sample game row tap does not navigate during preview', async () => {
  useEmptyAccountStore.setState({ isEmpty: true });

  const { getByText } = await renderScreen();
  await waitFor(() => expect(getByText('Factorio')).toBeTruthy());

  await fireEvent.press(getByText('Factorio'));

  expect(mockNavigate).not.toHaveBeenCalled();
});

test('an empty account overview caption shows the sample 90-day window', async () => {
  useEmptyAccountStore.setState({ isEmpty: true });

  const { getByText } = await renderScreen();

  await waitFor(() => expect(getByText('w ciągu ostatnich 90 dni')).toBeTruthy());
});

test('a non-empty account keeps the live stats untouched', async () => {
  useEmptyAccountStore.setState({ isEmpty: false });

  const { getByText, queryByText } = await renderScreen();

  await waitFor(() => expect(getByText('Adventure')).toBeTruthy());
  expect(queryByText('PRZYKŁADOWE DANE')).toBeNull();
});

test('changing period collapses an expanded top-games list back to 5 rows', async () => {
  const games = Array.from({ length: 7 }, (_, i) => ({
    game_id: i + 1,
    game_name: `Game ${i + 1}`,
    cover_image_url: null,
    total_seconds: (7 - i) * 3600,
  }));
  (getStatsSummary as jest.Mock).mockResolvedValue({
    days: 7, window_start: null, window_end: '', total_seconds: 25200, previous_total_seconds: 0,
    avg_session_seconds: 3600, longest_session_seconds: 0, longest_session_game_id: null,
    longest_session_game_name: null, new_games_count: 7, pending_errors: [],
    per_game: games,
  });

  const { getByText, queryByText } = await renderScreen();
  await waitFor(() => expect(getByText('Game 5')).toBeTruthy());
  expect(queryByText('Game 6')).toBeNull();

  await fireEvent.press(getByText('Pokaż więcej'));
  expect(getByText('Game 6')).toBeTruthy();
  expect(getByText('Game 7')).toBeTruthy();

  await fireEvent.press(getByText('30 DNI'));
  await waitFor(() => expect(getByText('Game 5')).toBeTruthy());
  expect(queryByText('Game 6')).toBeNull();
  expect(getByText('Pokaż więcej')).toBeTruthy();
});

test('first fetch failure with no cache shows ErrorBanner with retry and hides empty sections', async () => {
  (getStatsSummary as jest.Mock).mockClear();
  const err = new Error('net');
  (getStatsSummary as jest.Mock).mockRejectedValueOnce(err);
  (getHeatmap as jest.Mock).mockRejectedValueOnce(err);
  (getTrend as jest.Mock).mockRejectedValueOnce(err);
  (getGenres as jest.Mock).mockRejectedValueOnce(err);
  (getThemes as jest.Mock).mockRejectedValueOnce(err);
  (getReleaseYears as jest.Mock).mockRejectedValueOnce(err);
  (getCompanies as jest.Mock).mockRejectedValueOnce(err);

  const { getByText, queryByText } = await renderScreen();

  await waitFor(() => expect(getByText('BŁĄD POŁĄCZENIA')).toBeTruthy());
  expect(getByText('GAMETRACE')).toBeTruthy();
  expect(getByText('Statystyki')).toBeTruthy();
  expect(getByText('7 DNI')).toBeTruthy();
  expect(getByText('Nie udało się pobrać statystyk.')).toBeTruthy();
  expect(getByText('SPRÓBUJ PONOWNIE')).toBeTruthy();
  expect(queryByText('Brak sesji w tym okresie')).toBeNull();
  expect(queryByText('Brak danych')).toBeNull();
  expect(queryByText('PRZEGLĄD')).toBeNull();
  expect(queryByText('-')).toBeNull();

  await fireEvent.press(getByText('SPRÓBUJ PONOWNIE'));

  await waitFor(() => expect(getByText('Adventure')).toBeTruthy());
  expect(getStatsSummary).toHaveBeenCalledTimes(2);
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
  (getStatsSummary as jest.Mock).mockClear();
  const err = new Error('net');
  (getStatsSummary as jest.Mock).mockRejectedValueOnce(err);
  (getHeatmap as jest.Mock).mockRejectedValueOnce(err);
  (getTrend as jest.Mock).mockRejectedValueOnce(err);
  (getGenres as jest.Mock).mockRejectedValueOnce(err);
  (getThemes as jest.Mock).mockRejectedValueOnce(err);
  (getReleaseYears as jest.Mock).mockRejectedValueOnce(err);
  (getCompanies as jest.Mock).mockRejectedValueOnce(err);

  const { getByText, queryByText } = await renderScreen();

  await waitFor(() => expect(getByText('BŁĄD POŁĄCZENIA')).toBeTruthy());
  expect(getByText('SPRÓBUJ PONOWNIE')).toBeTruthy();

  await act(async () => {
    networkListener?.({ isConnected: true, isInternetReachable: true });
  });

  await waitFor(() => expect(getByText('Adventure')).toBeTruthy());
  expect(getStatsSummary).toHaveBeenCalledTimes(2);
  expect(queryByText('BŁĄD POŁĄCZENIA')).toBeNull();
});

test('pull-to-refresh on stale cached stats clears the stale banner when network recovers', async () => {
  const first = await renderScreen();
  await waitFor(() => expect(first.getByText('Adventure')).toBeTruthy());
  await first.unmount();

  mockAllStatsRejected();
  const { getByText, queryByText, getByTestId } = await renderScreen();
  await waitFor(() => expect(getByText(/Dane offline/)).toBeTruthy());

  // Network returns; trigger RefreshControl
  (getStatsSummary as jest.Mock).mockResolvedValue({
    days: 7, window_start: null, window_end: '', total_seconds: 3600, previous_total_seconds: 0,
    avg_session_seconds: 3600, longest_session_seconds: 0, longest_session_game_id: null,
    longest_session_game_name: null, new_games_count: 1, pending_errors: [], per_game: [],
  });
  (getHeatmap as jest.Mock).mockResolvedValue({ days: 7, cells: [] });
  (getTrend as jest.Mock).mockResolvedValue({ granularity: 'day', buckets: [] });
  (getGenres as jest.Mock).mockResolvedValue({ items: [{ genre: 'Adventure', total_seconds: 3600 }] });
  (getThemes as jest.Mock).mockResolvedValue({ items: [] });
  (getReleaseYears as jest.Mock).mockResolvedValue({ items: [] });
  (getCompanies as jest.Mock).mockResolvedValue({ items: [] });

  const scroll = getByTestId('statsScroll');
  await act(async () => {
    await scroll.props.refreshControl.props.onRefresh();
  });

  await waitFor(() => expect(queryByText(/Dane offline/)).toBeNull());
});
