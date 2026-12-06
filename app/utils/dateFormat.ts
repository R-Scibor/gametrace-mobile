import { intlLocale } from '../i18n/resolve';

export function formatShortDate(iso: string, language: string): string {
  return new Date(iso).toLocaleDateString(intlLocale(language), {
    day: '2-digit',
    month: 'short',
  });
}

export function formatFieldDateTime(date: Date, language: string): string {
  const locale = intlLocale(language);
  const datePart = date.toLocaleDateString(locale, { day: '2-digit', month: 'short' });
  const timePart = date.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${datePart}, ${timePart}`;
}
