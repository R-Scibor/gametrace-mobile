import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Network from 'expo-network';

const BASE_BACKOFF_MS = 2000;
const MAX_BACKOFF_MS = 30000;

export type RetryOnReconnectOptions = {
    enabled: boolean;
    onRetry: () => Promise<boolean | void> | boolean | void;
};

/**
 * Determine reachability from an expo-network state snapshot.
 * Returns null when neither field is a boolean (unknown state).
 */
export function isStateReachable(
    state: Pick<Network.NetworkState, 'isConnected' | 'isInternetReachable'> | null | undefined,
): boolean | null {
    if (!state) return null;
    if (typeof state.isInternetReachable === 'boolean') {
        return state.isInternetReachable;
    }
    if (typeof state.isConnected === 'boolean') {
        return state.isConnected;
    }
    return null;
}

/**
 * Automatically retries a failed first-load fetch when connectivity returns,
 * the screen regains focus, or the app returns to the foreground, with
 * single-flight and exponential-backoff guards.
 */
export function useRetryOnReconnect({ enabled, onRetry }: RetryOnReconnectOptions): void {
    const enabledRef = useRef(enabled);
    enabledRef.current = enabled;

    const onRetryRef = useRef(onRetry);
    onRetryRef.current = onRetry;

    const reachableRef = useRef<boolean | null>(null);
    const inFlightRef = useRef(false);
    const attemptRef = useRef(0);
    const backoffUntilRef = useRef(0);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const mountedRef = useRef(true);
    const hasMountedFocusRef = useRef(false);
    const runRetryRef = useRef<() => Promise<void>>(async () => {});

    const clearTimer = useCallback(() => {
        if (timerRef.current != null) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
    }, []);

    const resetBackoff = useCallback(() => {
        clearTimer();
        attemptRef.current = 0;
        backoffUntilRef.current = 0;
    }, [clearTimer]);

    const scheduleTimer = useCallback((delayMs: number) => {
        clearTimer();
        timerRef.current = setTimeout(() => {
            timerRef.current = null;
            if (!mountedRef.current || !enabledRef.current || reachableRef.current !== true) {
                if (!enabledRef.current) {
                    attemptRef.current = 0;
                    backoffUntilRef.current = 0;
                }
                return;
            }
            void runRetryRef.current();
        }, delayMs);
    }, [clearTimer]);

    const runRetry = useCallback(async () => {
        if (!mountedRef.current || !enabledRef.current || inFlightRef.current) return;
        if (reachableRef.current !== true) return;

        const remainingBackoff = backoffUntilRef.current - Date.now();
        if (remainingBackoff > 0) {
            if (timerRef.current == null) {
                scheduleTimer(remainingBackoff);
            }
            return;
        }

        clearTimer();
        inFlightRef.current = true;
        let succeeded = false;
        try {
            const result = await onRetryRef.current();
            succeeded = result !== false;
        } catch {
            succeeded = false;
        } finally {
            inFlightRef.current = false;
        }

        if (!mountedRef.current) return;

        if (succeeded) {
            resetBackoff();
            return;
        }

        attemptRef.current += 1;
        const delay = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * (2 ** (attemptRef.current - 1)));
        backoffUntilRef.current = Date.now() + delay;

        if (reachableRef.current === true) {
            scheduleTimer(delay);
        }
    }, [clearTimer, resetBackoff, scheduleTimer]);

    runRetryRef.current = runRetry;

    const checkAndTrigger = useCallback(() => {
        if (!mountedRef.current || !enabledRef.current || inFlightRef.current) return;
        if (reachableRef.current === true) {
            void runRetry();
            return;
        }
        if (reachableRef.current === false) {
            return;
        }
        void Network.getNetworkStateAsync()
            .then((state) => {
                if (!mountedRef.current) return;
                const reachable = isStateReachable(state);
                if (reachable !== null && reachableRef.current === null) {
                    reachableRef.current = reachable;
                }
                if (reachableRef.current === true) {
                    void runRetry();
                }
            })
            .catch(() => {});
    }, [runRetry]);

    // Reset backoff when the error state clears, except during an active retry
    // where Library/Stats momentarily toggle loading flags while failing.
    useEffect(() => {
        if (!enabled && !inFlightRef.current) {
            resetBackoff();
        }
    }, [enabled, resetBackoff]);

    useEffect(() => {
        mountedRef.current = true;
        let active = true;

        Network.getNetworkStateAsync()
            .then((state) => {
                if (!active) return;
                const reachable = isStateReachable(state);
                if (reachable !== null && reachableRef.current === null) {
                    reachableRef.current = reachable;
                }
            })
            .catch(() => {});

        const networkSub = Network.addNetworkStateListener((event) => {
            if (!active) return;
            const next = isStateReachable(event);
            const prev = reachableRef.current;
            if (next !== null) {
                reachableRef.current = next;
            }
            if (next === false) {
                clearTimer();
                return;
            }
            if (prev !== true && next === true) {
                void runRetry();
            }
        });

        const appStateSub = AppState.addEventListener('change', (nextState) => {
            if (!active) return;
            if (nextState === 'active') {
                checkAndTrigger();
            }
        });

        return () => {
            active = false;
            mountedRef.current = false;
            clearTimer();
            networkSub?.remove?.();
            appStateSub?.remove?.();
        };
    }, [checkAndTrigger, clearTimer, runRetry]);

    // Stable dependency array ensures flipping enabled while focused does not
    // immediately re-fire; only real subsequent focus events trigger a retry.
    useFocusEffect(
        useCallback(() => {
            if (!hasMountedFocusRef.current) {
                hasMountedFocusRef.current = true;
                return;
            }
            checkAndTrigger();
        }, [checkAndTrigger]),
    );
}
