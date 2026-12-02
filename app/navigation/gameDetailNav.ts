import type { GameDetailParams } from './types';

export type GameDetailSourceTab = 'Dashboard' | 'Stats';
export type OpenGameDetailParams = Omit<GameDetailParams, 'fromTab'>;

type OpenNavigation = {
    navigate: (...args: any[]) => void;
};

type LeaveNavigation = {
    goBack: () => void;
    navigate: (...args: any[]) => void;
    canGoBack?: () => boolean;
    getState?: () => { index?: number } | undefined;
};

/**
 * Opens GameDetail from another tab (`fromTab`) or pushes it from LibraryList.
 *
 * When `fromTab` is provided (Dashboard or Stats), navigates to the Library tab
 * and resets its stack to a single GameDetail route carrying `fromTab` so back
 * returns to the origin tab instead of an unrelated LibraryList. Without
 * `fromTab`, pushes GameDetail onto the current Library stack.
 */
export function openGameDetail(
    navigation: OpenNavigation,
    params: OpenGameDetailParams,
    fromTab?: GameDetailSourceTab,
): void {
    if (fromTab) {
        navigation.navigate('Library', {
            state: {
                routes: [{ name: 'GameDetail', params: { ...params, fromTab } }],
                index: 0,
            },
        });
        return;
    }
    navigation.navigate('GameDetail', params);
}

/**
 * Leaves GameDetail from either the header back button or Android hardware back.
 *
 * Pops to LibraryList when the Library stack has a route beneath GameDetail.
 * When GameDetail is the only route in the stack and `fromTab` is set, jumps
 * back to that origin tab; otherwise falls back to `goBack()` so the tab
 * navigator's `backBehavior="history"` handles hardware back.
 */
export function leaveGameDetail(
    navigation: LeaveNavigation,
    fromTab?: GameDetailSourceTab,
): boolean {
    const stackIndex = navigation.getState?.()?.index;
    const canPopStack = typeof stackIndex === 'number'
        ? stackIndex > 0
        : navigation.canGoBack?.() ?? !fromTab;

    if (canPopStack) {
        navigation.goBack();
        return true;
    }
    if (fromTab) {
        navigation.navigate(fromTab);
        return true;
    }
    if (navigation.canGoBack?.()) {
        navigation.goBack();
        return true;
    }
    return false;
}
