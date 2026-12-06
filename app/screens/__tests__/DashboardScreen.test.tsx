import React from 'react';
import { StyleSheet } from 'react-native';
import { render, waitFor, fireEvent, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Network from 'expo-network';
import DashboardScreen from '../DashboardScreen';
import { useServerStore } from '../../store/serverStore';
import { useAuthStore } from '../../store/authStore';
import { useEmptyAccountStore } from '../../store/emptyAccountStore';
import { computeRecentLayout, LIST_BOTTOM_PADDING } from '../../utils/dashboardLayout';
import { colors } from '../../theme/colors';
import type { Session } from '../../types/api';

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
  useFocusEffect: (cb: () => void) => { const React = require('react'); React.useEffect(cb, []); },
}));

// getDashboardSummary lives in api/stats; getGameStats lives in api/games
// (useGameStats.ts:1). Mocking them from the wrong module leaves the real axios
// client in play and the test hangs on a network call.
jest.mock('../../api/stats', () => ({ getDashboardSummary: jest.fn() }));
jest.mock('../../api/games', () => ({ getGameStats: jest.fn() }));
jest.mock('../../api/sessions', () => ({ listSessions: jest.fn() }));

import { getDashboardSummary } from '../../api/stats';
import { getGameStats } from '../../api/games';
import { listSessions } from '../../api/sessions';

const EMPTY_SUMMARY = {
  total_seconds_today: 0, total_seconds_7d: 0, total_seconds_30d: 0,
  active_session: null, pending_errors: [],
};

const completedSession: Session = {
  id: 1, game_id: 5, game: { id: 5, primary_name: 'Hollow Knight', cover_image_url: null },
  start_time: new Date().toISOString(), end_time: new Date().toISOString(),
  duration_seconds: 3600, status: 'COMPLETED', source: 'MANUAL', notes: null,
  created_at: new Date().toISOString(),
};

const errorSession: Session = { ...completedSession, id: 2, status: 'ERROR', duration_seconds: null };

const REALISTIC_GAMES = [
  'Hollow Knight',
  'Hades',
  'Celeste',
  'Factorio',
  'Wiedźmin 3',
  "Baldur's Gate 3",
  'Stardew Valley',
  'Elden Ring',
  'Cyberpunk 2077',
  'Slay the Spire',
];

const REALISTIC_DURATIONS = [900, 1800, 2700, 3600, 4500, 5400, 6000, 6600, 7200, 2400];

const makeTenSessions = (): Session[] => {
  const now = Date.now();
  return REALISTIC_GAMES.map((name, i) => {
    const start = new Date(now - (i + 1) * 24 * 60 * 60 * 1000);
    const duration = REALISTIC_DURATIONS[i];
    const end = new Date(start.getTime() + duration * 1000);
    return {
      id: 100 + i,
      game_id: 10 + i,
      game: { id: 10 + i, primary_name: name, cover_image_url: null },
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      duration_seconds: duration,
      status: 'COMPLETED',
      source: i % 2 === 0 ? 'BOT' : 'MANUAL',
      notes: null,
      created_at: end.toISOString(),
    };
  });
};

const LIST_TOP = 300;
/** Simulates a viewport that leaves `available` dp for the list below a list top at LIST_TOP. */
async function layoutList(getByTestId: (id: string) => any, available: number) {
  await fireEvent(getByTestId('dashboardScroll'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 400, height: LIST_TOP + available + LIST_BOTTOM_PADDING } },
  });
  await fireEvent(getByTestId('listRegion'), 'layout', {
    nativeEvent: { layout: { x: 0, y: LIST_TOP, width: 400, height: available } },
  });
}

beforeEach(async () => {
  await AsyncStorage.clear();
  useServerStore.setState({ serverUrl: 'https://s.example/api/v1' });
  useAuthStore.setState({ token: 't', user: { discordId: '1', username: 'u' }, isAdmin: false, isAuthenticated: true });
  useEmptyAccountStore.setState({ isEmpty: null });
  mockNavigate.mockReset();
  (getDashboardSummary as jest.Mock).mockResolvedValue(EMPTY_SUMMARY);
  (getGameStats as jest.Mock).mockResolvedValue(null);
  (listSessions as jest.Mock).mockResolvedValue([]);
});

function renderScreen() {
  return render(
    <SafeAreaProvider>
      <DashboardScreen />
    </SafeAreaProvider>
  );
}

test('first load with no cached data shows placeholders instead of a spinner', async () => {
  (getDashboardSummary as jest.Mock).mockReturnValue(new Promise(() => {}));
  const { getByTestId, getByText, queryByText } = await renderScreen();
  expect(getByTestId('skeleton')).toBeTruthy();
  expect(getByText('Dashboard')).toBeTruthy();
  expect(queryByText('GAMETRACE')).toBeNull();
});

test('an empty account publishes the flag and shows guidance plus the sample preview', async () => {
  const { getByText, getByTestId } = await renderScreen();

  await waitFor(() => expect(useEmptyAccountStore.getState().isEmpty).toBe(true));
  await layoutList(getByTestId, 400);
  expect(getByText('PIERWSZE KROKI')).toBeTruthy();
  expect(getByText('PRZYKŁADOWE DANE')).toBeTruthy();
  expect(getByText("Baldur's Gate 3")).toBeTruthy();
});

test('an account with history publishes false and shows neither', async () => {
  (listSessions as jest.Mock).mockResolvedValue([completedSession]);

  const { queryByText, getAllByText, getByTestId } = await renderScreen();

  await waitFor(() => expect(useEmptyAccountStore.getState().isEmpty).toBe(false));
  await layoutList(getByTestId, 400);
  expect(queryByText('PIERWSZE KROKI')).toBeNull();
  expect(queryByText('PRZYKŁADOWE DANE')).toBeNull();
  // Hollow Knight is both the hero spotlight and the (only) row in the list below it.
  expect(getAllByText('Hollow Knight')).toHaveLength(2);
});

test('stays undetermined while recents are still loading', async () => {
  // A promise that never settles: the dashboard resolves, recents do not.
  (listSessions as jest.Mock).mockReturnValue(new Promise(() => {}));

  const { queryByText } = await renderScreen();

  await waitFor(() => expect(getDashboardSummary).toHaveBeenCalled());
  // recents still hold their `initialData: []`, which must NOT be read as empty
  expect(useEmptyAccountStore.getState().isEmpty).toBeNull();
  expect(queryByText('PRZYKŁADOWE DANE')).toBeNull();
});

test('stays undetermined when recents fail with no cached snapshot', async () => {
  (getDashboardSummary as jest.Mock).mockClear();
  (listSessions as jest.Mock).mockClear();
  let inFlight = 0;
  let calls = 0;
  (listSessions as jest.Mock).mockImplementation(() => {
    calls += 1;
    inFlight += 1;
    return Promise.reject(new Error('net')).finally(() => { inFlight -= 1; });
  });

  const { queryByText, getByTestId } = await renderScreen();

  await waitFor(() => expect(getDashboardSummary).toHaveBeenCalled());
  await waitFor(() => expect(calls).toBeGreaterThan(0));
  await waitFor(() => expect(getByTestId('dashboardScroll')).toBeTruthy());
  await waitFor(() => expect(inFlight).toBe(0));
  await act(async () => { await Promise.resolve(); });
  await waitFor(() => expect(inFlight).toBe(0));

  expect(useEmptyAccountStore.getState().isEmpty).toBeNull();
  expect(queryByText('PRZYKŁADOWE DANE')).toBeNull();
});

test('stays undetermined when summary has history but recents return an empty list', async () => {
  (getDashboardSummary as jest.Mock).mockClear();
  (listSessions as jest.Mock).mockClear();
  let inFlight = 0;
  let calls = 0;
  (getDashboardSummary as jest.Mock).mockResolvedValue({
    ...EMPTY_SUMMARY,
    total_seconds_30d: 3600,
  });
  (listSessions as jest.Mock).mockImplementation(() => {
    calls += 1;
    inFlight += 1;
    return Promise.resolve([]).finally(() => { inFlight -= 1; });
  });

  const { queryByText, getByText, getByTestId } = await renderScreen();

  await waitFor(() => expect(getDashboardSummary).toHaveBeenCalled());
  await waitFor(() => expect(calls).toBeGreaterThan(0));
  await waitFor(() => expect(getByTestId('dashboardScroll')).toBeTruthy());
  await waitFor(() => expect(getByText('1.0')).toBeTruthy());
  await waitFor(() => expect(inFlight).toBe(0));
  await act(async () => { await Promise.resolve(); });
  await waitFor(() => expect(inFlight).toBe(0));
  await layoutList(getByTestId, 400);

  expect(useEmptyAccountStore.getState().isEmpty).toBeNull();
  expect(queryByText('PRZYKŁADOWE DANE')).toBeNull();
  expect(queryByText('PIERWSZE KROKI')).toBeNull();
});

test('ERROR-only recents with summary pending_errors keep real rows, show GetStartedCard, and get no sample overlay', async () => {
  (getDashboardSummary as jest.Mock).mockResolvedValue({
    ...EMPTY_SUMMARY,
    pending_errors: [{ id: 10, game_id: 5, game_name: 'Hollow Knight', start_time: '2026-10-12T18:00:00.000Z' }],
  });
  (listSessions as jest.Mock).mockResolvedValue([errorSession]);

  const { getByText, queryByText, getByTestId } = await renderScreen();

  await waitFor(() => expect(getByText('PIERWSZE KROKI')).toBeTruthy());
  await layoutList(getByTestId, 400);
  expect(queryByText('PRZYKŁADOWE DANE')).toBeNull();
  expect(queryByText("Baldur's Gate 3")).toBeNull();
  expect(getByText('BŁĄD')).toBeTruthy();
  expect(getByText('1 nieudana sesja wymaga uwagi')).toBeTruthy();
});

test('first live ONGOING session with empty recents does not re-fetch recents on dashboard sync', async () => {
  jest.useFakeTimers();
  try {
    (getDashboardSummary as jest.Mock).mockClear();
    (listSessions as jest.Mock).mockClear();
    (getDashboardSummary as jest.Mock).mockResolvedValue({
      ...EMPTY_SUMMARY,
      active_session: {
        id: 12,
        game_id: 88,
        game_name: 'Hades II',
        cover_image_url: null,
        start_time: new Date().toISOString(),
      },
    });
    (listSessions as jest.Mock).mockResolvedValue([]);

    const { getByText } = await renderScreen();
    await waitFor(() => expect(getByText('Hades II')).toBeTruthy());
    await act(async () => {});
    const callsAfterMount = (listSessions as jest.Mock).mock.calls.length;

    // Advance one 30s dashboard poll: summary updates lastSyncTime, recents must NOT be re-fetched
    await act(async () => {
      jest.advanceTimersByTime(30000);
    });
    expect(getDashboardSummary).toHaveBeenCalledTimes(2);
    expect(listSessions).toHaveBeenCalledTimes(callsAfterMount);
  } finally {
    jest.useRealTimers();
  }
});

test('renders adaptive row count and rowHeight for 10 sessions at height 500', async () => {
  const sessions = makeTenSessions();
  (listSessions as jest.Mock).mockResolvedValue(sessions);

  const { getByTestId, getAllByTestId } = await renderScreen();

  await waitFor(() => expect(useEmptyAccountStore.getState().isEmpty).toBe(false));
  await layoutList(getByTestId, 500);

  const expected = computeRecentLayout(500, sessions.length);
  const rows = getAllByTestId('recentSessionRow');
  expect(rows).toHaveLength(expected.visibleCount);
  for (const row of rows) {
    expect(StyleSheet.flatten(row.props.style)).toMatchObject({ height: expected.rowHeight });
  }
});

test('renders exactly 3 rows when listRegion height is 200', async () => {
  const sessions = makeTenSessions();
  (listSessions as jest.Mock).mockResolvedValue(sessions);

  const { getByTestId, getAllByTestId } = await renderScreen();

  await waitFor(() => expect(useEmptyAccountStore.getState().isEmpty).toBe(false));
  await layoutList(getByTestId, 200);

  expect(getAllByTestId('recentSessionRow')).toHaveLength(3);
});

test('renders BOT and RĘCZNA source labels without glyph marks', async () => {
  const botSession: Session = {
    ...completedSession,
    id: 10,
    source: 'BOT',
  };
  const manualSession: Session = {
    ...completedSession,
    id: 11,
    game_id: 6,
    game: { id: 6, primary_name: 'Celeste', cover_image_url: null },
    source: 'MANUAL',
  };
  (listSessions as jest.Mock).mockResolvedValue([botSession, manualSession]);

  const { getByText, queryByText, getByTestId } = await renderScreen();

  await waitFor(() => expect(useEmptyAccountStore.getState().isEmpty).toBe(false));
  await layoutList(getByTestId, 400);

  expect(getByText('BOT')).toBeTruthy();
  expect(getByText('RĘCZNA')).toBeTruthy();
  expect(queryByText(/⬡/)).toBeNull();
});

test('renders plain header without GAMETRACE eyebrow, white stat values, and flat error banner with Napraw CTA', async () => {
  (getDashboardSummary as jest.Mock).mockResolvedValue({
    ...EMPTY_SUMMARY,
    total_seconds_today: 3600,
    total_seconds_7d: 7200,
    total_seconds_30d: 0,
    pending_errors: [errorSession],
  });
  (listSessions as jest.Mock).mockResolvedValue([completedSession]);

  const { getByText, getAllByText, queryByText, getByTestId } = await renderScreen();

  await waitFor(() => expect(getByText('Dashboard')).toBeTruthy());
  expect(queryByText('GAMETRACE')).toBeNull();
  expect(queryByText(/◈/)).toBeNull();
  expect(queryByText('!')).toBeNull();
  const banner = StyleSheet.flatten(getByTestId('pending-errors-banner').props.style);
  expect(banner.backgroundColor).toBeUndefined();
  expect(banner.borderWidth).toBeUndefined();
  expect(banner.borderRadius).toBeUndefined();
  expect(banner).toMatchObject({ borderLeftWidth: 2, borderLeftColor: colors.warn });
  expect(queryByText(/⚠/)).toBeNull();
  expect(getByText('Napraw')).toBeTruthy();
  expect(queryByText(/Napraw →/)).toBeNull();

  expect(StyleSheet.flatten(getByText('1.0').props.style)).toMatchObject({ color: colors.text });
  expect(StyleSheet.flatten(getByText('2.0').props.style)).toMatchObject({ color: colors.text });
  // 0.0 appears on the 30d tile (and possibly hero if mocked); the tile value uses colors.text2
  const zeros = getAllByText('0.0');
  expect(StyleSheet.flatten(zeros[zeros.length - 1].props.style)).toMatchObject({ color: colors.text2 });
});

test('tapping a completed recent session opens GameDetail via Library stack reset with fromTab Dashboard', async () => {
  (listSessions as jest.Mock).mockResolvedValue([completedSession]);

  const { getByTestId } = await renderScreen();
  await waitFor(() => expect(useEmptyAccountStore.getState().isEmpty).toBe(false));
  await layoutList(getByTestId, 400);

  await fireEvent.press(getByTestId('recentSessionRow'));

  expect(mockNavigate).toHaveBeenCalledWith('Library', {
    state: {
      routes: [
        { name: 'LibraryList' },
        {
          name: 'GameDetail',
          params: {
            gameId: 5,
            gameName: 'Hollow Knight',
            coverImageUrl: null,
            fromTab: 'Dashboard',
          },
        },
      ],
      index: 1,
    },
  });
});

test('tapping the last-played spotlight card passes gameName and coverImageUrl to GameDetail', async () => {
  const nteSession: Session = {
    ...completedSession,
    id: 99,
    game_id: 77,
    game: {
      id: 77,
      primary_name: 'NTE: Neverness to Everness',
      cover_image_url: 'https://example.com/nte.jpg',
    },
  };
  (listSessions as jest.Mock).mockResolvedValue([nteSession]);

  const { getAllByText, getByTestId } = await renderScreen();
  await waitFor(() => expect(useEmptyAccountStore.getState().isEmpty).toBe(false));
  await layoutList(getByTestId, 400);

  // First occurrence is the HeroSpotlight card above the recent sessions list.
  await fireEvent.press(getAllByText('NTE: Neverness to Everness')[0]);

  expect(mockNavigate).toHaveBeenCalledWith('Library', {
    state: {
      routes: [
        { name: 'LibraryList' },
        {
          name: 'GameDetail',
          params: {
            gameId: 77,
            gameName: 'NTE: Neverness to Everness',
            coverImageUrl: 'https://example.com/nte.jpg',
            fromTab: 'Dashboard',
          },
        },
      ],
      index: 1,
    },
  });
});

test('tapping the active session card passes gameName and coverImageUrl to GameDetail', async () => {
  (getDashboardSummary as jest.Mock).mockResolvedValue({
    ...EMPTY_SUMMARY,
    active_session: {
      id: 12,
      game_id: 88,
      game_name: 'Hades II',
      cover_image_url: 'https://example.com/hades2.jpg',
      start_time: new Date().toISOString(),
    },
  });

  const { getByText } = await renderScreen();
  await waitFor(() => expect(getByText('Hades II')).toBeTruthy());

  await fireEvent.press(getByText('Hades II'));

  expect(mockNavigate).toHaveBeenCalledWith('Library', {
    state: {
      routes: [
        { name: 'LibraryList' },
        {
          name: 'GameDetail',
          params: {
            gameId: 88,
            gameName: 'Hades II',
            coverImageUrl: 'https://example.com/hades2.jpg',
            fromTab: 'Dashboard',
          },
        },
      ],
      index: 1,
    },
  });
});

test('first fetch failure with no cache shows header, ErrorBanner with retry, and no empty-state copy', async () => {
  (getDashboardSummary as jest.Mock).mockClear();
  (listSessions as jest.Mock).mockClear();
  (getDashboardSummary as jest.Mock).mockRejectedValue(new Error('net'));
  (listSessions as jest.Mock).mockRejectedValue(new Error('net'));

  const { getByText, queryByText, getByTestId, getAllByText } = await renderScreen();

  await waitFor(() => expect(getByText('BŁĄD POŁĄCZENIA')).toBeTruthy());
  expect(getByText('Dashboard')).toBeTruthy();
  expect(getByText('Nie udało się pobrać danych. Sprawdź połączenie.')).toBeTruthy();
  expect(getByText('SPRÓBUJ PONOWNIE')).toBeTruthy();
  expect(queryByText('Brak sesji do wyświetlenia')).toBeNull();

  const summaryCallsBeforeRetry = (getDashboardSummary as jest.Mock).mock.calls.length;
  const sessionCallsBeforeRetry = (listSessions as jest.Mock).mock.calls.length;
  (getDashboardSummary as jest.Mock).mockResolvedValue(EMPTY_SUMMARY);
  (listSessions as jest.Mock).mockResolvedValue([completedSession]);

  await fireEvent.press(getByText('SPRÓBUJ PONOWNIE'));

  await waitFor(() => expect(getByTestId('dashboardScroll')).toBeTruthy());
  await layoutList(getByTestId, 400);
  expect(getAllByText('Hollow Knight').length).toBeGreaterThanOrEqual(1);
  expect((getDashboardSummary as jest.Mock).mock.calls.length).toBeGreaterThan(summaryCallsBeforeRetry);
  expect((listSessions as jest.Mock).mock.calls.length).toBeGreaterThan(sessionCallsBeforeRetry);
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
  (getDashboardSummary as jest.Mock).mockClear();
  (listSessions as jest.Mock).mockClear();
  (getDashboardSummary as jest.Mock).mockRejectedValue(new Error('net'));
  (listSessions as jest.Mock).mockRejectedValue(new Error('net'));

  const { getByText, queryByText, getByTestId, getAllByText } = await renderScreen();

  await waitFor(() => expect(getByText('BŁĄD POŁĄCZENIA')).toBeTruthy());
  expect(getByText('SPRÓBUJ PONOWNIE')).toBeTruthy();

  (getDashboardSummary as jest.Mock).mockResolvedValue(EMPTY_SUMMARY);
  (listSessions as jest.Mock).mockResolvedValue([completedSession]);

  await act(async () => {
    networkListener?.({ isConnected: true, isInternetReachable: true });
  });

  await waitFor(() => expect(getByTestId('dashboardScroll')).toBeTruthy());
  await layoutList(getByTestId, 400);
  expect(getAllByText('Hollow Knight').length).toBeGreaterThanOrEqual(1);
  expect(queryByText('BŁĄD POŁĄCZENIA')).toBeNull();
  expect(useEmptyAccountStore.getState().isEmpty).toBe(false);
});
