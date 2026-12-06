import { renderHook, act, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { usePaginatedCachedFetch } from '../usePaginatedCachedFetch';
import { useServerStore } from '../../store/serverStore';
import { useAuthStore } from '../../store/authStore';

const SERVER = 'https://s.example/api/v1';

function deferred<T>() {
    let resolve!: (v: T) => void;
    let reject!: (e?: unknown) => void;
    const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
}

beforeEach(async () => {
    await AsyncStorage.clear();
    useServerStore.setState({ serverUrl: SERVER });
    useAuthStore.setState({ token: 't', user: { discordId: '1', username: 'u' }, isAdmin: false, isAuthenticated: true });
});

test('page-0 reload resets paginationError', async () => {
    let failPage2 = true;
    const fetchPage = jest.fn(async (skip: number) => {
        if (skip === 0) return { total: 4, items: ['a', 'b'] };
        if (failPage2) throw new Error('net');
        return { total: 4, items: ['c', 'd'] };
    });

    const { result } = await renderHook(() =>
        usePaginatedCachedFetch({ feature: 'list:1', fetchPage }),
    );

    await waitFor(() => expect(result.current.items).toEqual(['a', 'b']));
    expect(result.current.hasMore).toBe(true);

    await act(async () => { await result.current.loadMore(); });
    expect(result.current.paginationError).toBe(true);

    failPage2 = false;
    await act(async () => { await result.current.onRefresh(); });
    expect(result.current.paginationError).toBe(false);
    expect(result.current.items).toEqual(['a', 'b']);
});

test('in-flight loadMore response is ignored when feature key changes', async () => {
    const page2A = deferred<{ total: number; items: string[] }>();
    const fetchPageFor = (tab: string) => async (skip: number) => {
        if (tab === 'a') {
            if (skip === 0) return { total: 4, items: ['a1', 'a2'] };
            return page2A.promise;
        }
        return { total: 1, items: ['b1'] };
    };

    const { result, rerender } = await renderHook(
        ({ tab }: { tab: string }) =>
            usePaginatedCachedFetch({ feature: `list:${tab}`, fetchPage: fetchPageFor(tab) }),
        { initialProps: { tab: 'a' } },
    );

    await waitFor(() => expect(result.current.items).toEqual(['a1', 'a2']));

    let loadPromise!: Promise<void>;
    await act(async () => {
        loadPromise = result.current.loadMore();
    });

    await rerender({ tab: 'b' });
    await waitFor(() => expect(result.current.items).toEqual(['b1']));

    await act(async () => {
        page2A.resolve({ total: 4, items: ['a3', 'a4'] });
        await loadPromise;
    });

    expect(result.current.items).toEqual(['b1']);
    expect(result.current.total).toBe(1);
});
