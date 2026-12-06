import { useServerStore } from '../store/serverStore';
import { useLocalCoversStore } from '../store/localCoversStore';

// cover_image_url contract (docs/api.md → Static): a leading "/" (e.g.
// /covers/40.png) is served by the static-file mount and must be resolved
// against the API origin, not the /api/v1-prefixed base used for requests.
// Absolute IGDB CDN URLs are used as-is.
export const resolveCoverUrl = (url: string | null | undefined): string | null => {
    if (!url) return null;
    if (!url.startsWith('/')) return url;
    const serverUrl = useServerStore.getState().serverUrl;
    if (!serverUrl) return null;
    const origin = serverUrl.replace(/\/api\/v1\/?$/, '');
    return `${origin}${url}`;
};

export function useCoverUri(
    gameId: number | null | undefined,
    fallbackUri: string | null | undefined,
): string | null {
    const localUri = useLocalCoversStore((s) =>
        gameId != null ? s.covers[gameId] : undefined,
    );
    return localUri ?? resolveCoverUrl(fallbackUri);
}
