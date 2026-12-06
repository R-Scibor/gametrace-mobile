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

type RetryControllerState = {
    enabled: boolean;
    onRetry: RetryOnReconnectOptions['onRetry'];
    reachable: boolean | null;
    inFlight: boolean;
    attempt: number;
    backoffUntil: number;
    timer: ReturnType<typeof setTimeout> | null;
    mounted: boolean;
    focused: boolean;
    appActive: boolean;
    hasMountedFocus: boolean;
};

/**
 * Automatically retries a failed first-load fetch when connectivity returns,
 * the screen regains focus, or the app returns to the foreground, with
 * single-flight and exponential-backoff guards.
 */
export function useRetryOnReconnect({ enabled, onRetry }: RetryOnReconnectOptions): void {
    const initialActive =
        AppState.currentState !== 'background' && AppState.currentState !== 'inactive';

    const stateRef = useRef<RetryControllerState>({
        enabled,
        onRetry,
        reachable: null,
        inFlight: false,
        attempt: 0,
        backoffUntil: 0,
        timer: null,
        mounted: true,
        focused: true,
        appActive: initialActive,
        hasMountedFocus: false,
    });
    stateRef.current.enabled = enabled;
    stateRef.current.onRetry = onRetry;

    const clearTimer = () => {
        const s = stateRef.current;
        if (s.timer != null) {
            clearTimeout(s.timer);
            s.timer = null;
        }
    };

    const resetBackoff = () => {
        const s = stateRef.current;
        clearTimer();
        s.attempt = 0;
        s.backoffUntil = 0;
    };

    const canRun = (s: RetryControllerState) =>
        s.mounted && s.enabled && s.focused && s.appActive;

    const scheduleTimer = (delayMs: number) => {
        clearTimer();
        stateRef.current.timer = setTimeout(() => {
            const s = stateRef.current;
            s.timer = null;
            if (!canRun(s) || s.reachable !== true) {
                if (!s.enabled) {
                    s.attempt = 0;
                    s.backoffUntil = 0;
                }
                return;
            }
            void runRetry();
        }, delayMs);
    };

    const runRetry = async () => {
        const s = stateRef.current;
        if (!canRun(s) || s.inFlight || s.reachable !== true) return;

        const remainingBackoff = s.backoffUntil - Date.now();
        if (remainingBackoff > 0) {
            if (s.timer == null) {
                scheduleTimer(remainingBackoff);
            }
            return;
        }

        clearTimer();
        s.inFlight = true;
        let succeeded = false;
        try {
            const result = await s.onRetry();
            succeeded = result !== false;
        } catch {
            succeeded = false;
        } finally {
            s.inFlight = false;
        }

        if (!s.mounted) return;

        if (succeeded || !s.enabled) {
            resetBackoff();
            return;
        }

        s.attempt += 1;
        const delay = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * (2 ** (s.attempt - 1)));
        s.backoffUntil = Date.now() + delay;

        if (canRun(s) && s.reachable === true) {
            scheduleTimer(delay);
        }
    };

    const checkAndTrigger = () => {
        const s = stateRef.current;
        if (!canRun(s) || s.inFlight) return;
        if (s.reachable === true) {
            void runRetry();
            return;
        }
        // Re-query reachability when false or unknown — OS suspension often
        // drops network listener callbacks while the app is backgrounded.
        void Network.getNetworkStateAsync()
            .then((netState) => {
                if (!s.mounted) return;
                const reachable = isStateReachable(netState);
                if (reachable !== null) {
                    s.reachable = reachable;
                }
                if (s.reachable === true) {
                    void runRetry();
                }
            })
            .catch(() => {});
    };

    const actionsRef = useRef({ clearTimer, resetBackoff, runRetry, checkAndTrigger });
    actionsRef.current = { clearTimer, resetBackoff, runRetry, checkAndTrigger };

    // Reset backoff when the error state clears, except during an active retry
    // where Library/Stats momentarily toggle loading flags while failing.
    useEffect(() => {
        if (!enabled && !stateRef.current.inFlight) {
            actionsRef.current.resetBackoff();
        }
    }, [enabled]);

    useEffect(() => {
        const s = stateRef.current;
        s.mounted = true;

        Network.getNetworkStateAsync()
            .then((netState) => {
                if (!s.mounted) return;
                const reachable = isStateReachable(netState);
                if (reachable !== null && s.reachable === null) {
                    s.reachable = reachable;
                }
            })
            .catch(() => {});

        const networkSub = Network.addNetworkStateListener((event) => {
            if (!s.mounted) return;
            const next = isStateReachable(event);
            const prev = s.reachable;
            if (next !== null) {
                s.reachable = next;
            }
            if (next === false) {
                actionsRef.current.clearTimer();
                return;
            }
            if (prev !== true && next === true) {
                void actionsRef.current.runRetry();
            }
        });

        const appStateSub = AppState.addEventListener('change', (nextState) => {
            if (!s.mounted) return;
            s.appActive = nextState === 'active';
            if (s.appActive) {
                actionsRef.current.checkAndTrigger();
            } else {
                actionsRef.current.clearTimer();
            }
        });

        return () => {
            s.mounted = false;
            actionsRef.current.clearTimer();
            networkSub?.remove?.();
            appStateSub?.remove?.();
        };
    }, []);

    // Stable dependency array ensures flipping enabled while focused does not
    // immediately re-fire; only real subsequent focus events trigger a retry.
    useFocusEffect(
        useCallback(() => {
            const s = stateRef.current;
            s.focused = true;
            if (!s.hasMountedFocus) {
                s.hasMountedFocus = true;
            } else {
                actionsRef.current.checkAndTrigger();
            }
            return () => {
                s.focused = false;
                actionsRef.current.clearTimer();
            };
        }, []),
    );
}
