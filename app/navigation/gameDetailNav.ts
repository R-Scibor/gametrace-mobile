import type { GameDetailParams } from './types';

export type GameDetailSourceTab = 'Dashboard' | 'Stats';
export type OpenGameDetailParams = Omit<GameDetailParams, 'fromTab'>;

type LibraryStackResetParams = {
    state: {
        routes: Array<
            | { name: 'LibraryList' }
            | { name: 'GameDetail'; params: GameDetailParams }
        >;
        index: number;
    };
};

type OpenNavigation = {
    navigate: (screen: 'Library', params: LibraryStackResetParams) => void;
};

type ParentTabState = {
    routes?: Array<{ key: string; name: string }>;
    history?: Array<{ type?: string; key: string }>;
};

type ParentTabNavigation = {
    goBack?: () => void;
    navigate?: (screen: GameDetailSourceTab) => void;
    getState?: () => ParentTabState | undefined;
};

type LeaveNavigation = {
    goBack: () => void;
    navigate: (screen: GameDetailSourceTab) => void;
    popToTop?: () => void;
    canGoBack?: () => boolean;
    getState?: () => { index?: number } | undefined;
    getParent?: () => ParentTabNavigation | undefined;
};

/**
 * Opens GameDetail from another tab (`Dashboard` or `Stats`).
 *
 * Navigates to the Library tab and resets its stack with `LibraryList` at
 * index 0 and `GameDetail` at index 1 carrying `fromTab`, so native
 * `tabPress` `popToTop()` still works while Back returns to `fromTab`.
 */
export function openGameDetail(
    navigation: OpenNavigation,
    params: OpenGameDetailParams,
    fromTab: GameDetailSourceTab,
): void {
    navigation.navigate('Library', {
        state: {
            routes: [
                { name: 'LibraryList' },
                { name: 'GameDetail', params: { ...params, fromTab } },
            ],
            index: 1,
        },
    });
}

function parentPreviousTabIs(parentState: ParentTabState | undefined, fromTab: GameDetailSourceTab): boolean {
    const history = parentState?.history;
    const routes = parentState?.routes;
    if (!history || history.length < 2 || !routes) return false;
    const prevKey = history[history.length - 2]?.key;
    if (!prevKey) return false;
    const prevRoute = routes.find((r) => r.key === prevKey);
    return prevRoute?.name === fromTab;
}

/**
 * Leaves GameDetail from either the header back button or Android hardware back.
 *
 * When `fromTab` is set (opened from Dashboard or Stats), returns to that origin
 * tab (preferring `parent.goBack()` when the previous tab history entry is
 * already `fromTab` to avoid inverting `backBehavior="history"` into a back-button
 * loop) and resets the Library stack back to `LibraryList`.
 * Without `fromTab`, pops `GameDetail` off `LibraryStack`.
 */
export function leaveGameDetail(
    navigation: LeaveNavigation,
    fromTab?: GameDetailSourceTab,
): boolean {
    const stackIndex = navigation.getState?.()?.index;

    if (fromTab) {
        const parent = navigation.getParent?.();
        const parentState = parent?.getState?.();
        if (parentPreviousTabIs(parentState, fromTab) && parent?.goBack) {
            parent.goBack();
        } else if (parent?.navigate) {
            parent.navigate(fromTab);
        } else {
            navigation.navigate(fromTab);
        }
        if ((stackIndex ?? 0) > 0) {
            navigation.popToTop?.();
        }
        return true;
    }

    const canPopStack = typeof stackIndex === 'number'
        ? stackIndex > 0
        : Boolean(navigation.canGoBack?.());

    if (canPopStack) {
        navigation.goBack();
        return true;
    }
    if (navigation.canGoBack?.()) {
        navigation.goBack();
        return true;
    }
    return false;
}
