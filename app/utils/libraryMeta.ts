import type { Game } from '../types/api';
import { formatDuration } from './duration';
import i18n from '../i18n';
import { intlLocale } from '../i18n/resolve';

export interface GameMeta {
  playtime: string;
  lastPlayed: string | null;
}

export function formatGameMeta(game: Game): GameMeta {
  const playtime = formatDuration(game.total_seconds);
  const lastPlayed = game.last_played
    ? new Date(game.last_played).toLocaleDateString(intlLocale(i18n.language), {
        day: '2-digit',
        month: 'short',
      })
    : null;
  return { playtime, lastPlayed };
}
