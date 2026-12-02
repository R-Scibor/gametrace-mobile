import fs from 'fs';
import path from 'path';

const FORBIDDEN_CHARS = /[–—·;→←↑↓×›▶✓⚠◈⬡✎✕⋯]/;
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

const FILES = ['onboarding', 'server', 'auth', 'account'];

describe('first-run, auth and deletion gate copy rules', () => {
  for (const lang of ['en', 'pl'] as const) {
    const entries = FILES.flatMap((name) => collectStrings(read(lang, name), `${lang}/${name}`));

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

  test('taglines are plain caps text and differ from the sign in button', () => {
    for (const lang of ['en', 'pl']) {
      const auth = read(lang, 'auth');
      expect(auth.tagline).toBe(auth.tagline.toUpperCase());
      expect(auth.tagline).not.toBe(auth.signIn);
      expect(read(lang, 'server').tagline).toBe(read(lang, 'server').tagline.toUpperCase());
      expect(read(lang, 'onboarding').welcome.tagline).toBe(read(lang, 'onboarding').welcome.tagline.toUpperCase());
    }
  });

  test('deletion status day counts have One, Few, Many and Other forms', () => {
    for (const lang of ['en', 'pl']) {
      const status = read(lang, 'account').status;
      for (const form of ['One', 'Few', 'Many', 'Other']) {
        expect(status[`daysLeft${form}`]).toContain('{{count}}');
      }
      expect(Object.keys(status).some((k) => k.startsWith('daysLeft_'))).toBe(false);
    }
  });

  test('en and pl key paths match', () => {
    for (const name of FILES) {
      const en = collectStrings(read('en', name)).map((e) => e.key).sort();
      const pl = collectStrings(read('pl', name)).map((e) => e.key).sort();
      expect(pl).toEqual(en);
    }
  });
});
