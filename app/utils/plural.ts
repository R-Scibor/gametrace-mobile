// Plural category for integer counts. Hermes can lack Intl.PluralRules data for
// Polish, which made i18next fall back to "other" for every count, so the rule
// lives here instead of in the locale plural suffixes.
export type PluralForm = 'One' | 'Few' | 'Many' | 'Other';

export const pluralForm = (language: string, count: number): PluralForm => {
  const n = Math.abs(Math.trunc(count));
  if (language.toLowerCase().startsWith('pl')) {
    if (n === 1) return 'One';
    const last = n % 10;
    const lastTwo = n % 100;
    if (last >= 2 && last <= 4 && !(lastTwo >= 12 && lastTwo <= 14)) return 'Few';
    return 'Many';
  }
  return n === 1 ? 'One' : 'Other';
};
