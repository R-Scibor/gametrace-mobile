import { AppState, AppStateStatus } from 'react-native';
import { renderHook, act } from '@testing-library/react-native';
import * as Network from 'expo-network';
import { useRetryOnReconnect, isStateReachable } from '../useRetryOnReconnect';

let focusCallback: (() => void | (() => void)) | null = null;
let focusCleanup: (() => void) | null = null;
jest.mock('@react-navigation/native', () => ({
    useFocusEffect: (cb: () => void | (() => void)) => {
        const React = require('react');
        focusCallback = cb;
        React.useEffect(() => {
            const res = cb();
            focusCleanup = typeof res === 'function' ? res : null;
            return () => {
                if (typeof res === 'function') res();
            };
        }, [cb]);
    },
}));

let networkListeners: Array<(event: Network.NetworkStateEvent) => void> = [];
let appStateListeners: Array<(state: AppStateStatus) => void> = [];

function emitNetwork(state: Network.NetworkStateEvent) {
    for (const listener of [...networkListeners]) {
        listener(state);
    }
}

function emitAppState(state: AppStateStatus) {
    for (const listener of [...appStateListeners]) {
        listener(state);
    }
}

function emitFocus() {
    const res = focusCallback?.();
    focusCleanup = typeof res === 'function' ? res : null;
}

function emitBlur() {
    focusCleanup?.();
    focusCleanup = null;
}

function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (err?: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
}

beforeEach(() => {
    focusCallback = null;
    focusCleanup = null;
    networkListeners = [];
    appStateListeners = [];

    jest.spyOn(Network, 'getNetworkStateAsync').mockResolvedValue({
        type: Network.NetworkStateType.WIFI,
        isConnected: true,
        isInternetReachable: true,
    });
    jest.spyOn(Network, 'addNetworkStateListener').mockImplementation((listener) => {
        networkListeners.push(listener);
        return {
            remove: () => {
                networkListeners = networkListeners.filter((l) => l !== listener);
            },
        } as ReturnType<typeof Network.addNetworkStateListener>;
    });
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
        appStateListeners.push(listener as (state: AppStateStatus) => void);
        return {
            remove: () => {
                appStateListeners = appStateListeners.filter((l) => l !== listener);
            },
        } as ReturnType<typeof AppState.addEventListener>;
    });
});

afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
});

test('isStateReachable uses boolean isInternetReachable first, otherwise falls back to isConnected', () => {
    expect(isStateReachable({ isConnected: true, isInternetReachable: false })).toBe(false);
    expect(isStateReachable({ isConnected: false, isInternetReachable: true })).toBe(true);
    expect(isStateReachable({ isConnected: true, isInternetReachable: undefined })).toBe(true);
    expect(isStateReachable({ isConnected: false, isInternetReachable: undefined })).toBe(false);
    expect(isStateReachable({ isConnected: true, isInternetReachable: null as unknown as boolean })).toBe(true);
    expect(isStateReachable({})).toBeNull();
});

test('when enabled and the network becomes reachable, onRetry is called', async () => {
    (Network.getNetworkStateAsync as jest.Mock).mockResolvedValue({
        isConnected: false,
        isInternetReachable: false,
    });
    const onRetry = jest.fn().mockResolvedValue(undefined);

    await renderHook(() => useRetryOnReconnect({ enabled: true, onRetry }));
    await act(async () => {});
    expect(onRetry).not.toHaveBeenCalled();

    await act(async () => {
        emitNetwork({ isConnected: true, isInternetReachable: true });
    });

    expect(onRetry).toHaveBeenCalledTimes(1);
});

test('when the network is still offline, onRetry is not called', async () => {
    (Network.getNetworkStateAsync as jest.Mock).mockResolvedValue({
        isConnected: false,
        isInternetReachable: false,
    });
    const onRetry = jest.fn().mockResolvedValue(undefined);

    await renderHook(() => useRetryOnReconnect({ enabled: true, onRetry }));
    await act(async () => {});

    await act(async () => {
        emitNetwork({ isConnected: true, isInternetReachable: false });
        emitFocus();
        emitAppState('active');
    });

    expect(onRetry).not.toHaveBeenCalled();
});

test('when already reachable and enabled is false, no retry', async () => {
    const onRetry = jest.fn().mockResolvedValue(undefined);

    await renderHook(() => useRetryOnReconnect({ enabled: false, onRetry }));
    await act(async () => {});

    await act(async () => {
        emitNetwork({ isConnected: false, isInternetReachable: false });
        emitNetwork({ isConnected: true, isInternetReachable: true });
        emitFocus();
        emitAppState('active');
    });

    expect(onRetry).not.toHaveBeenCalled();
});

test('flipping enabled to true while already focused does not call onRetry; a real focus event does', async () => {
    const onRetry = jest.fn().mockResolvedValue(undefined);

    const { rerender } = await renderHook(
        ({ enabled }: { enabled: boolean }) => useRetryOnReconnect({ enabled, onRetry }),
        { initialProps: { enabled: false } },
    );
    await act(async () => {});

    await rerender({ enabled: true });
    await act(async () => {});
    expect(onRetry).not.toHaveBeenCalled();

    await act(async () => {
        emitFocus();
    });
    expect(onRetry).toHaveBeenCalledTimes(1);
});

test('AppState going to active while enabled and reachable calls onRetry', async () => {
    const onRetry = jest.fn().mockResolvedValue(undefined);

    await renderHook(() => useRetryOnReconnect({ enabled: true, onRetry }));
    await act(async () => {});
    expect(onRetry).not.toHaveBeenCalled();

    await act(async () => {
        emitAppState('background');
        emitAppState('active');
    });

    expect(onRetry).toHaveBeenCalledTimes(1);
});

test('rapid reconnect, focus, and foreground events do not overlap while a retry is in flight', async () => {
    (Network.getNetworkStateAsync as jest.Mock).mockResolvedValue({
        isConnected: false,
        isInternetReachable: false,
    });
    const pending = deferred<void>();
    const onRetry = jest.fn().mockReturnValue(pending.promise);

    await renderHook(() => useRetryOnReconnect({ enabled: true, onRetry }));
    await act(async () => {});

    await act(async () => {
        emitNetwork({ isConnected: true, isInternetReachable: true });
        emitFocus();
        emitAppState('active');
        emitNetwork({ isConnected: false, isInternetReachable: false });
        emitNetwork({ isConnected: true, isInternetReachable: true });
    });

    expect(onRetry).toHaveBeenCalledTimes(1);

    await act(async () => {
        pending.resolve();
        await pending.promise;
    });
    expect(onRetry).toHaveBeenCalledTimes(1);
});

test('a failed auto-retry honors exponential backoff before firing again', async () => {
    jest.useFakeTimers();
    (Network.getNetworkStateAsync as jest.Mock).mockResolvedValue({
        isConnected: false,
        isInternetReachable: false,
    });
    const onRetry = jest.fn().mockRejectedValue(new Error('net'));

    await renderHook(() => useRetryOnReconnect({ enabled: true, onRetry }));
    await act(async () => {});

    // Initial reconnect fires attempt 1 immediately
    await act(async () => {
        emitNetwork({ isConnected: true, isInternetReachable: true });
    });
    expect(onRetry).toHaveBeenCalledTimes(1);

    // Rapid focus/foreground during 2s backoff does not fire immediately
    await act(async () => {
        jest.advanceTimersByTime(1000);
        emitFocus();
        emitAppState('active');
    });
    expect(onRetry).toHaveBeenCalledTimes(1);

    // At 2s, follow-up timer fires attempt 2
    await act(async () => {
        jest.advanceTimersByTime(1000);
    });
    expect(onRetry).toHaveBeenCalledTimes(2);

    // Next backoff is 4s: advancing 3.9s does not fire yet
    await act(async () => {
        jest.advanceTimersByTime(3900);
    });
    expect(onRetry).toHaveBeenCalledTimes(2);

    await act(async () => {
        jest.advanceTimersByTime(100);
    });
    expect(onRetry).toHaveBeenCalledTimes(3);
});

test('backoff resets after a successful retry', async () => {
    jest.useFakeTimers();
    (Network.getNetworkStateAsync as jest.Mock).mockResolvedValue({
        isConnected: false,
        isInternetReachable: false,
    });
    const onRetry = jest.fn()
        .mockRejectedValueOnce(new Error('net'))
        .mockRejectedValueOnce(new Error('net'))
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('net'))
        .mockResolvedValueOnce(undefined);

    await renderHook(() => useRetryOnReconnect({ enabled: true, onRetry }));
    await act(async () => {});

    // Call 1 (fails) -> schedules 2s
    await act(async () => {
        emitNetwork({ isConnected: true, isInternetReachable: true });
    });
    expect(onRetry).toHaveBeenCalledTimes(1);

    // Call 2 at +2s (fails) -> schedules 4s
    await act(async () => {
        jest.advanceTimersByTime(2000);
    });
    expect(onRetry).toHaveBeenCalledTimes(2);

    // Call 3 at +4s (succeeds) -> backoff resets
    await act(async () => {
        jest.advanceTimersByTime(4000);
    });
    expect(onRetry).toHaveBeenCalledTimes(3);

    // New trigger later starts immediately and fails -> next backoff is 2s again, not 8s
    await act(async () => {
        emitFocus();
    });
    expect(onRetry).toHaveBeenCalledTimes(4);

    await act(async () => {
        jest.advanceTimersByTime(2000);
    });
    expect(onRetry).toHaveBeenCalledTimes(5);
});

test('backoff resets and pending timer clears when enabled becomes false', async () => {
    jest.useFakeTimers();
    (Network.getNetworkStateAsync as jest.Mock).mockResolvedValue({
        isConnected: false,
        isInternetReachable: false,
    });
    const onRetry = jest.fn().mockRejectedValue(new Error('net'));

    const { rerender } = await renderHook(
        ({ enabled }: { enabled: boolean }) => useRetryOnReconnect({ enabled, onRetry }),
        { initialProps: { enabled: true } },
    );
    await act(async () => {});

    // Call 1 (fails) -> 2s timer scheduled
    await act(async () => {
        emitNetwork({ isConnected: true, isInternetReachable: true });
    });
    expect(onRetry).toHaveBeenCalledTimes(1);

    // Error cleared before 2s timer fires
    await rerender({ enabled: false });
    await act(async () => {
        jest.advanceTimersByTime(5000);
    });
    expect(onRetry).toHaveBeenCalledTimes(1);

    // Error returns and focus triggers: fires immediately (backoff was reset)
    await rerender({ enabled: true });
    await act(async () => {
        emitFocus();
    });
    expect(onRetry).toHaveBeenCalledTimes(2);
});

test('returning to foreground re-queries reachability even when cached reachable was false', async () => {
    (Network.getNetworkStateAsync as jest.Mock).mockResolvedValue({
        isConnected: false,
        isInternetReachable: false,
    });
    const onRetry = jest.fn().mockResolvedValue(true);

    await renderHook(() => useRetryOnReconnect({ enabled: true, onRetry }));
    await act(async () => {});
    expect(onRetry).not.toHaveBeenCalled();

    // Wi-Fi restored while backgrounded (listener dropped by OS)
    (Network.getNetworkStateAsync as jest.Mock).mockResolvedValue({
        isConnected: true,
        isInternetReachable: true,
    });

    await act(async () => {
        emitAppState('background');
        emitAppState('active');
    });

    expect(onRetry).toHaveBeenCalledTimes(1);
});

test('blur and background pause backoff timers until focus/foreground returns', async () => {
    jest.useFakeTimers();
    (Network.getNetworkStateAsync as jest.Mock).mockResolvedValue({
        isConnected: false,
        isInternetReachable: false,
    });
    const onRetry = jest.fn().mockRejectedValue(new Error('net'));

    await renderHook(() => useRetryOnReconnect({ enabled: true, onRetry }));
    await act(async () => {});

    // Attempt 1 fails -> schedules 2s timer
    await act(async () => {
        emitNetwork({ isConnected: true, isInternetReachable: true });
    });
    expect(onRetry).toHaveBeenCalledTimes(1);

    // Blur cancels the pending timer; advancing time does not poll
    await act(async () => {
        emitBlur();
        jest.advanceTimersByTime(10000);
    });
    expect(onRetry).toHaveBeenCalledTimes(1);

    // Focus resumes and runs attempt 2 (backoff elapsed)
    await act(async () => {
        emitFocus();
    });
    expect(onRetry).toHaveBeenCalledTimes(2);

    // Background cancels the 4s timer
    await act(async () => {
        emitAppState('background');
        jest.advanceTimersByTime(10000);
    });
    expect(onRetry).toHaveBeenCalledTimes(2);
});

test('backoff resets if enabled becomes false while a retry is in flight', async () => {
    jest.useFakeTimers();
    (Network.getNetworkStateAsync as jest.Mock).mockResolvedValue({
        isConnected: false,
        isInternetReachable: false,
    });
    const pending = deferred<boolean>();
    const onRetry = jest.fn().mockReturnValue(pending.promise);

    const { rerender } = await renderHook(
        ({ enabled }: { enabled: boolean }) => useRetryOnReconnect({ enabled, onRetry }),
        { initialProps: { enabled: true } },
    );
    await act(async () => {});

    await act(async () => {
        emitNetwork({ isConnected: true, isInternetReachable: true });
    });
    expect(onRetry).toHaveBeenCalledTimes(1);

    // Key changed / error cleared while retry is in flight
    await rerender({ enabled: false });
    await act(async () => {
        pending.resolve(false);
        await pending.promise;
    });

    await act(async () => {
        jest.advanceTimersByTime(10000);
    });
    expect(onRetry).toHaveBeenCalledTimes(1);
});
