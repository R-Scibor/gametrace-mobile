import { openGameDetail, leaveGameDetail } from '../gameDetailNav';

describe('openGameDetail', () => {
  test('resets the Library stack to a single GameDetail route when fromTab is set', () => {
    const navigate = jest.fn();

    openGameDetail({ navigate }, { gameId: 42, gameName: 'Hades' }, 'Dashboard');

    expect(navigate).toHaveBeenCalledWith('Library', {
      state: {
        routes: [
          {
            name: 'GameDetail',
            params: { gameId: 42, gameName: 'Hades', fromTab: 'Dashboard' },
          },
        ],
        index: 0,
      },
    });
  });

  test('pushes GameDetail directly when fromTab is omitted', () => {
    const navigate = jest.fn();

    openGameDetail({ navigate }, { gameId: 7, gameName: 'Celeste' });

    expect(navigate).toHaveBeenCalledWith('GameDetail', { gameId: 7, gameName: 'Celeste' });
  });
});

describe('leaveGameDetail', () => {
  test('navigates to fromTab when there is no stack to pop (index 0)', () => {
    const goBack = jest.fn();
    const navigate = jest.fn();
    const navigation = {
      goBack,
      navigate,
      canGoBack: () => true,
      getState: () => ({ index: 0 }),
    };

    const handled = leaveGameDetail(navigation, 'Stats');

    expect(handled).toBe(true);
    expect(navigate).toHaveBeenCalledWith('Stats');
    expect(goBack).not.toHaveBeenCalled();
  });

  test('navigates to fromTab when canGoBack is false and getState is absent', () => {
    const goBack = jest.fn();
    const navigate = jest.fn();
    const navigation = {
      goBack,
      navigate,
      canGoBack: () => false,
    };

    const handled = leaveGameDetail(navigation, 'Dashboard');

    expect(handled).toBe(true);
    expect(navigate).toHaveBeenCalledWith('Dashboard');
    expect(goBack).not.toHaveBeenCalled();
  });

  test('calls goBack when the stack has routes beneath GameDetail', () => {
    const goBack = jest.fn();
    const navigate = jest.fn();
    const navigation = {
      goBack,
      navigate,
      canGoBack: () => true,
      getState: () => ({ index: 1 }),
    };

    const handled = leaveGameDetail(navigation);

    expect(handled).toBe(true);
    expect(goBack).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  test('falls back to goBack when stack is at index 0 with no fromTab and canGoBack is true', () => {
    const goBack = jest.fn();
    const navigate = jest.fn();
    const navigation = {
      goBack,
      navigate,
      canGoBack: () => true,
      getState: () => ({ index: 0 }),
    };

    const handled = leaveGameDetail(navigation);

    expect(handled).toBe(true);
    expect(goBack).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  test('returns false when stack cannot pop, no fromTab, and canGoBack is false', () => {
    const goBack = jest.fn();
    const navigate = jest.fn();
    const navigation = {
      goBack,
      navigate,
      canGoBack: () => false,
      getState: () => ({ index: 0 }),
    };

    const handled = leaveGameDetail(navigation);

    expect(handled).toBe(false);
    expect(goBack).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });
});
