import { intlLocale } from '../i18n/resolve';
import { TrendGranularity } from '../types/api';
import { pluralForm } from './plural';

export type CompanyCountKey = 'gameCountOne' | 'gameCountFew' | 'gameCountMany' | 'gameCountOther';

export function formatHours(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function formatHoursShort(seconds: number): string {
  const h = seconds / 3600;
  if (h >= 10) return `${Math.round(h)}h`;
  return `${h.toFixed(1)}h`;
}

export function periodDelta(total: number, previous: number): { text: string; up: boolean } | null {
  if (previous <= 0) return null;
  const delta = (total - previous) / previous;
  const up = delta >= 0;
  const pct = Math.abs(Math.round(delta * 100));
  return { text: `${up ? '+' : '-'}${pct}%`, up };
}

export function formatBucketLabel(granularity: TrendGranularity, iso: string, language: string): string {
  const d = new Date(iso);
  const f = (x: Date) =>
    `${String(x.getDate()).padStart(2, '0')}.${String(x.getMonth() + 1).padStart(2, '0')}`;
  if (granularity === 'day') return f(d);
  if (granularity === 'week') {
    const end = new Date(d);
    end.setDate(d.getDate() + 6);
    return `${f(d)} - ${f(end)}`;
  }
  return d.toLocaleDateString(intlLocale(language), { month: 'short', year: 'numeric' });
}

export function companyCountKey(language: string, count: number): CompanyCountKey {
  return `gameCount${pluralForm(language, count)}`;
}
