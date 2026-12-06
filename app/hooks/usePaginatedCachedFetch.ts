import { useCallback, useEffect, useRef, useState } from 'react';
import { useCachedFetch } from './useCachedFetch';

export type PaginatedPage<TItem> = {
    items: TItem[];
    total: number;
};

type Options<TItem> = {
    feature: string;
    fetchPage: (skip: number) => Promise<PaginatedPage<TItem>>;
    enabled?: boolean;
    onSuccess?: (page: PaginatedPage<TItem>) => void;
};

const EMPTY_PAGE: PaginatedPage<never> = { items: [], total: 0 };

/**
 * Paginated list wrapper over `useCachedFetch`: page 0 hydrates from cache and
 * stays authoritative, while subsequent pages append under a generation guard
 * so tab/filter/refresh changes drop in-flight `loadMore` responses and reset
 * sticky `paginationError`.
 */
export function usePaginatedCachedFetch<TItem>({
    feature,
    fetchPage,
    enabled = true,
    onSuccess,
}: Options<TItem>) {
    const [items, setItems] = useState<TItem[]>([]);
    const [total, setTotal] = useState(0);
    const [loadingMore, setLoadingMore] = useState(false);
    const [paginationError, setPaginationError] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

    const pageGenRef = useRef(0);
    const fetchPageRef = useRef(fetchPage);
    fetchPageRef.current = fetchPage;

    const {
        data: page0Data,
        isLoading,
        isStale,
        lastSyncTime,
        error,
        refetch,
    } = useCachedFetch<PaginatedPage<TItem>>(
        feature,
        () => fetchPageRef.current(0),
        {
            enabled,
            initialData: EMPTY_PAGE as PaginatedPage<TItem>,
            onSuccess,
        },
    );

    useEffect(() => {
        pageGenRef.current += 1;
        setLoadingMore(false);
        setPaginationError(false);
    }, [feature]);

    useEffect(() => {
        pageGenRef.current += 1;
        const page = page0Data ?? (EMPTY_PAGE as PaginatedPage<TItem>);
        setItems(page.items);
        setTotal(page.total);
        setPaginationError(false);
    }, [page0Data]);

    const hasMore = items.length < total;

    const loadMore = useCallback(async () => {
        if (!enabled || loadingMore || isLoading || !hasMore) return;
        const gen = pageGenRef.current;
        setLoadingMore(true);
        try {
            const res = await fetchPageRef.current(items.length);
            if (gen !== pageGenRef.current) return;
            setItems((prev) => [...prev, ...res.items]);
            setTotal(res.total);
            setPaginationError(false);
        } catch {
            if (gen !== pageGenRef.current) return;
            setPaginationError(true);
        } finally {
            if (gen === pageGenRef.current) {
                setLoadingMore(false);
            }
        }
    }, [enabled, loadingMore, isLoading, hasMore, items.length]);

    const onRefresh = useCallback(async () => {
        pageGenRef.current += 1;
        setLoadingMore(false);
        setPaginationError(false);
        setRefreshing(true);
        await refetch();
        setRefreshing(false);
    }, [refetch]);

    return {
        items,
        setItems,
        total,
        hasMore,
        isLoading,
        isStale,
        lastSyncTime,
        error,
        loadingMore,
        paginationError,
        refreshing,
        loadMore,
        onRefresh,
        refetch,
    };
}
