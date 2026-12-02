import fs from 'fs';
import path from 'path';

const FORBIDDEN_CHARS = /[–—·;→←↑↓×›⚠◈⬡✎✕⋯]/;
const EMOJI_RE = /\p{Extended_Pictographic}/u;

const localesDir = path.join(__dirname, '..', 'locales');

function collectStrings(obj: unknown, prefix = ''): Array<{ key: string; value: string }> {
  if (typeof obj === 'string') {
    return [{ key: prefix, value: obj }];
  }
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) {
    return [];
  }
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
    collectStrings(v, prefix ? `${prefix}.${k}` : k),
  );
}

describe('stats copy rules', () => {
  const readStats = (lang: 'en' | 'pl') =>
    JSON.parse(fs.readFileSync(path.join(localesDir, lang, 'stats.json'), 'utf8'));

  const enStats = readStats('en');
  const plStats = readStats('pl');

  for (const [lang, stats] of [['en', enStats], ['pl', plStats]] as const) {
    const entries = collectStrings(stats, `${lang}/stats`);

    test(`${lang} stats copy contains no forbidden symbols or emoji`, () => {
      for (const { key, value } of entries) {
        expect({ key, value, hasForbidden: FORBIDDEN_CHARS.test(value) }).toEqual({
          key,
          value,
          hasForbidden: false,
        });
        expect({ key, value, hasEmoji: EMOJI_RE.test(value) }).toEqual({
          key,
          value,
          hasEmoji: false,
        });
      }
    });

    test(`${lang} stats copy contains no spaced hyphen or equals sign`, () => {
      for (const { key, value } of entries) {
        expect({ key, value, hasSpacedHyphen: value.includes(' - ') }).toEqual({
          key,
          value,
          hasSpacedHyphen: false,
        });
        expect({ key, value, hasEquals: value.includes('=') }).toEqual({
          key,
          value,
          hasEquals: false,
        });
      }
    });
  }

  test('pl gameCount plural forms differ appropriately', () => {
    expect(plStats.gameCountOne).not.toBe(plStats.gameCountFew);
    expect(plStats.gameCountFew).not.toBe(plStats.gameCountMany);
    expect(plStats.gameCountOne).not.toBe(plStats.gameCountMany);
  });

  test('en and pl stats.json have identical key paths', () => {
    const enKeys = collectStrings(enStats).map((e) => e.key).sort();
    const plKeys = collectStrings(plStats).map((e) => e.key).sort();
    expect(enKeys).toEqual(plKeys);
  });
});
