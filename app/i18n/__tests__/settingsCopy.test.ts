import fs from 'fs';
import path from 'path';

const FORBIDDEN_CHARS = /[–—·;→←↑↓×›✓⚠◈⬡✎✕⋯]/;
const EMOJI_RE = /\p{Extended_Pictographic}/u;

const localesDir = path.join(__dirname, '..', 'locales');

function collectStrings(obj: unknown, prefix = ''): Array<{ key: string; value: string }> {
  if (typeof obj === 'string') return [{ key: prefix, value: obj }];
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) return [];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
    collectStrings(v, prefix ? `${prefix}.${k}` : k),
  );
}

const read = (lang: string, name: string) =>
  JSON.parse(fs.readFileSync(path.join(localesDir, lang, `${name}.json`), 'utf8'));

describe('settings, trash and account copy rules', () => {
  for (const lang of ['en', 'pl'] as const) {
    const entries = [
      ...collectStrings(read(lang, 'settings'), `${lang}/settings`),
      ...collectStrings(read(lang, 'trash'), `${lang}/trash`),
      ...collectStrings(read(lang, 'account'), `${lang}/account`),
      ...collectStrings(
        { summary: read(lang, 'onboarding').policy.summary, openFull: read(lang, 'onboarding').policy.openFull },
        `${lang}/onboarding.policy`,
      ),
    ];

    test(`${lang} copy contains no forbidden symbols or emoji`, () => {
      for (const { key, value } of entries) {
        expect({ key, bad: FORBIDDEN_CHARS.test(value) || EMOJI_RE.test(value) }).toEqual({ key, bad: false });
      }
    });

    test(`${lang} copy has no spaced hyphen`, () => {
      for (const { key, value } of entries) {
        expect({ key, bad: value.includes(' - ') }).toEqual({ key, bad: false });
      }
    });
  }

  test('trash purge countdown has One, Few, Many and Other forms in both languages', () => {
    for (const lang of ['en', 'pl']) {
      const purge = read(lang, 'trash').purge;
      for (const form of ['One', 'Few', 'Many', 'Other']) {
        expect(typeof purge[`inDays${form}`]).toBe('string');
        expect(purge[`inDays${form}`]).toContain('{{days}}');
      }
    }
  });

  test('en and pl key paths match for settings, trash and account', () => {
    for (const name of ['settings', 'trash', 'account']) {
      const en = collectStrings(read('en', name)).map((e) => e.key).sort();
      const pl = collectStrings(read('pl', name)).map((e) => e.key).sort();
      expect(pl).toEqual(en);
    }
  });
});
