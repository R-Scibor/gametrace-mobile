import React from 'react';
import { BackHandler } from 'react-native';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useServerStore } from '../../store/serverStore';
import { useAuthStore } from '../../store/authStore';
import { getGameStats } from '../../api/games';
import i18n from '../../i18n';
import { intlLocale } from '../../i18n/resolve';

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: false })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true })),
}));

jest.mock('../../api/games', () => ({
  getGameSessions: jest.fn(async () => []),
  updateGamePreference: jest.fn(),
  getGameStats: jest.fn(async () => ({ total_seconds: 0, session_count: 0 })),
  getGames: jest.fn(async () => ({ total: 0, items: [] })),
}));

jest.mock('../../api/reports', () => ({ submitReport: jest.fn() }));

jest.mock('../../components/Cover', () => {
  const { View } = require('react-native');
  return () => <View testID="cover" />;
});

jest.mock('../../components/MergeCandidateSheet', () => {
  const { Text } = require('react-native');
  return function MockMergeCandidateSheet({
    visible,
    source,
  }: {
    visible: boolean;
    onClose: () => void;
    source: { id: number; name: string };
  }) {
    if (!visible) return null;
    return (
      <Text>
        merge-sheet:{source.id}:{source.name}
      </Text>
    );
  };
});

const mockGoBack = jest.fn();
const mockNavigate = jest.fn();
const mockGetState = jest.fn(() => ({ index: 1 }));
let mockRouteParams: {
  gameId: number;
  gameName?: string;
  coverImageUrl?: string | null;
  enrichmentStatus?: string;
  isAccepted?: boolean | null;
  isIgnored?: boolean;
  fromTab?: 'Dashboard' | 'Stats';
} = {
  gameId: 42,
  gameName: '  Elden Ring  ',
  coverImageUrl: null,
  enrichmentStatus: 'ENRICHED',
  isAccepted: true,
  isIgnored: false,
};

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: mockGoBack, navigate: mockNavigate, getState: mockGetState }),
  useRoute: () => ({ params: mockRouteParams }),
  useFocusEffect: (cb: () => void | (() => void)) => {
    const React = require('react');
    React.useEffect(() => cb(), [cb]);
  },
}));

import GameDetailScreen from '../GameDetailScreen';

beforeEach(async () => {
  await AsyncStorage.clear();
  useServerStore.setState({ serverUrl: 'https://s.example/api/v1' });
  useAuthStore.setState({
    token: 't',
    user: { discordId: '1', username: 'u' },
    isAdmin: false,
    isAuthenticated: true,
  });
  mockGoBack.mockReset();
  mockNavigate.mockReset();
  mockGetState.mockReset();
  mockGetState.mockReturnValue({ index: 1 });
  (getGameStats as jest.Mock).mockReset();
  (getGameStats as jest.Mock).mockResolvedValue({ total_seconds: 0, session_count: 0 });
  mockRouteParams = {
    gameId: 42,
    gameName: '  Elden Ring  ',
    coverImageUrl: null,
    enrichmentStatus: 'ENRICHED',
    isAccepted: true,
    isIgnored: false,
  };
});

function renderScreen() {
  return render(
    <SafeAreaProvider>
      <GameDetailScreen />
    </SafeAreaProvider>,
  );
}

test('game menu shows Zgłoś duplikat after cover actions and opens merge sheet with trimmed name', async () => {
  const { getByLabelText, getByText, queryByText } = await renderScreen();

  expect(queryByText('Zgłoś duplikat')).toBeNull();

  await fireEvent.press(getByLabelText('OPCJE'));

  expect(getByText('Zgłoś duplikat')).toBeTruthy();
  expect(getByText('Ta sama gra podzielona na dwa wpisy')).toBeTruthy();
  expect(getByText('Anuluj')).toBeTruthy();

  await fireEvent.press(getByText('Zgłoś duplikat'));

  await waitFor(() => {
    expect(getByText('merge-sheet:42:Elden Ring')).toBeTruthy();
  });
  // Menu closed after opening the sheet entry point
  expect(queryByText('OPCJE')).toBeNull();
});

test('merge sheet source name falls back to dash when gameName missing', async () => {
  mockRouteParams = {
    gameId: 7,
    gameName: '   ',
    coverImageUrl: null,
    enrichmentStatus: 'ENRICHED',
    isAccepted: true,
    isIgnored: false,
  };

  const { getByLabelText, getByText } = await renderScreen();
  await fireEvent.press(getByLabelText('OPCJE'));
  await fireEvent.press(getByText('Zgłoś duplikat'));

  await waitFor(() => {
    expect(getByText('merge-sheet:7:-')).toBeTruthy();
  });
});

test('header displays BIBLIOTEKA back button and GAMETRACE eyebrow', async () => {
  const { getByText, queryByText } = await renderScreen();

  expect(getByText('BIBLIOTEKA')).toBeTruthy();
  expect(getByText('GAMETRACE')).toBeTruthy();
  expect(queryByText('Szczegóły gry')).toBeNull();
});

test('shows needs-review tag for NEEDS_REVIEW unaccepted games', async () => {
  mockRouteParams = {
    gameId: 11,
    gameName: 'Hades',
    coverImageUrl: null,
    enrichmentStatus: 'NEEDS_REVIEW',
    isAccepted: false,
    isIgnored: false,
  };

  const { getByText, queryByText } = await renderScreen();

  expect(getByText('DO SPRAWDZENIA')).toBeTruthy();
  expect(queryByText('ZAAKCEPTOWANA')).toBeNull();
});

test('shows last played eyebrow from stats and W bibliotece when no stats', async () => {
  const iso = '2026-10-12T18:00:00.000Z';
  const expectedDate = new Date(iso).toLocaleDateString(intlLocale(i18n.language), {
    day: '2-digit',
    month: 'short',
  });
  (getGameStats as jest.Mock).mockResolvedValueOnce({
    game_id: 42,
    total_seconds: 3600,
    session_count: 1,
    first_played: iso,
    last_played: iso,
  });

  const { getByText } = await renderScreen();

  await waitFor(() => {
    expect(getByText(`Ostatnio grane ${expectedDate}`)).toBeTruthy();
  });
});

test('shows W bibliotece eyebrow when stats have no last_played', async () => {
  const { getByText } = await renderScreen();

  await waitFor(() => {
    expect(getByText('W bibliotece')).toBeTruthy();
  });
});

test('game title falls back to - when empty', async () => {
  mockRouteParams = {
    gameId: 7,
    gameName: '   ',
    coverImageUrl: null,
    enrichmentStatus: 'ENRICHED',
    isAccepted: false,
    isIgnored: false,
  };

  const { getAllByText } = await renderScreen();

  expect(getAllByText('-').length).toBeGreaterThanOrEqual(1);
});

test('header back pops stack when opened from Library', async () => {
  mockGetState.mockReturnValue({ index: 1 });
  const { getByText } = await renderScreen();

  await fireEvent.press(getByText('BIBLIOTEKA'));

  expect(mockGoBack).toHaveBeenCalledTimes(1);
  expect(mockNavigate).not.toHaveBeenCalled();
});

test('header back and hardware back jump to fromTab when stack cannot pop', async () => {
  const addSpy = jest.spyOn(BackHandler, 'addEventListener');
  mockGetState.mockReturnValue({ index: 0 });
  mockRouteParams = {
    ...mockRouteParams,
    fromTab: 'Dashboard',
  };

  const { getByText } = await renderScreen();

  await fireEvent.press(getByText('DASHBOARD'));
  expect(mockNavigate).toHaveBeenCalledWith('Dashboard');
  expect(mockGoBack).not.toHaveBeenCalled();

  mockNavigate.mockClear();
  const hardwareCall = addSpy.mock.calls.find(([event]) => event === 'hardwareBackPress');
  expect(hardwareCall).toBeTruthy();
  const listener = hardwareCall![1] as () => boolean;
  const handled = listener();
  expect(handled).toBe(true);
  expect(mockNavigate).toHaveBeenCalledWith('Dashboard');
  addSpy.mockRestore();
});
