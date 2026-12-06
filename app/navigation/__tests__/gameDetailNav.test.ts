import { openGameDetail, leaveGameDetail } from '../gameDetailNav';

describe('openGameDetail', () => {
  test('resets the Library stack with LibraryList at 0 and GameDetail at 1', () => {
    const navigate = jest.fn();

    openGameDetail({ navigate }, { gameId: 42, gameName: 'Hades' }, 'Dashboard');

    expect(navigate).toHaveBeenCalledWith('Library', {
      state: {
        routes: [
          { name: 'LibraryList' },
          {
            name: 'GameDetail',
            params: { gameId: 42, gameName: 'Hades', fromTab: 'Dashboard' },
          },
        ],
        index: 1,
      },
    });
  });
});

describe('leaveGameDetail', () => {
  test('uses parent.goBack() and resets stack when previous tab history entry is fromTab', () => {
    const goBack = jest.fn();
    const navigate = jest.fn();
    const popToTop = jest.fn();
    const parentGoBack = jest.fn();
    const parentNavigate = jest.fn();
    const navigation = {
      goBack,
      navigate,
      popToTop,
      canGoBack: () => true,
      getState: () => ({ index: 1 }),
      getParent: () => ({
        goBack: parentGoBack,
        navigate: parentNavigate,
        getState: () => ({
          routes: [
            { key: 'tab-dash', name: 'Dashboard' },
            { key: 'tab-lib', name: 'Library' },
          ],
          history: [
            { type: 'route', key: 'tab-dash' },
            { type: 'route', key: 'tab-lib' },
          ],
        }),
      }),
    };

    const handled = leaveGameDetail(navigation, 'Dashboard');

    expect(handled).toBe(true);
    expect(parentGoBack).toHaveBeenCalledTimes(1);
    expect(parentNavigate).not.toHaveBeenCalled();
    expect(popToTop).toHaveBeenCalledTimes(1);
    expect(goBack).not.toHaveBeenCalled();
  });

  test('navigates to fromTab and resets stack when previous tab history entry differs', () => {
    const goBack = jest.fn();
    const navigate = jest.fn();
    const popToTop = jest.fn();
    const parentGoBack = jest.fn();
    const parentNavigate = jest.fn();
    const navigation = {
      goBack,
      navigate,
      popToTop,
      getState: () => ({ index: 1 }),
      getParent: () => ({
        goBack: parentGoBack,
        navigate: parentNavigate,
        getState: () => ({
          routes: [
            { key: 'tab-dash', name: 'Dashboard' },
            { key: 'tab-lib', name: 'Library' },
          ],
          history: [
            { type: 'route', key: 'tab-dash' },
            { type: 'route', key: 'tab-lib' },
          ],
        }),
      }),
    };

    const handled = leaveGameDetail(navigation, 'Stats');

    expect(handled).toBe(true);
    expect(parentGoBack).not.toHaveBeenCalled();
    expect(parentNavigate).toHaveBeenCalledWith('Stats');
    expect(popToTop).toHaveBeenCalledTimes(1);
  });

  test('falls back to navigation.navigate(fromTab) when parent navigator is absent', () => {
    const goBack = jest.fn();
    const navigate = jest.fn();
    const popToTop = jest.fn();
    const navigation = {
      goBack,
      navigate,
      popToTop,
      canGoBack: () => false,
      getState: () => ({ index: 1 }),
    };

    const handled = leaveGameDetail(navigation, 'Dashboard');

    expect(handled).toBe(true);
    expect(navigate).toHaveBeenCalledWith('Dashboard');
    expect(popToTop).toHaveBeenCalledTimes(1);
    expect(goBack).not.toHaveBeenCalled();
  });

  test('calls goBack when opened from LibraryList (stack index > 0, no fromTab)', () => {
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
