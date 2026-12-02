import { formatGameMeta } from '../libraryMeta';
import i18n from '../../i18n';
import { intlLocale } from '../../i18n/resolve';
import type { Game } from '../../types/api';

const makeGame = (overrides: Partial<Game> = {}): Game => ({
  id: 1,
  primary_name: 'Hollow Knight',
  cover_image_url: null,
  cover_source: 'EXTERNAL',
  enrichment_status: 'ENRICHED',
  is_ignored: false,
  is_accepted: true,
  total_seconds: 13080,
  last_played: '2026-10-12T18:00:00.000Z',
  ...overrides,
});

describe('formatGameMeta', () => {
  test('formats playtime and short date when last_played is set', () => {
    const game = makeGame();
    const expectedDate = new Date('2026-10-12T18:00:00.000Z').toLocaleDateString(
      intlLocale(i18n.language),
      { day: '2-digit', month: 'short' },
    );

    expect(formatGameMeta(game)).toEqual({
      playtime: '3h 38m',
      lastPlayed: expectedDate,
    });
  });

  test('returns dash for zero playtime and null when last_played is null', () => {
    const game = makeGame({ total_seconds: 0, last_played: null });

    expect(formatGameMeta(game)).toEqual({
      playtime: '-',
      lastPlayed: null,
    });
  });
});
