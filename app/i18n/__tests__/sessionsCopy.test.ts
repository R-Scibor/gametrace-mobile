import fs from 'fs';
import path from 'path';

const FORBIDDEN_CHARS = /[–—·;→←⚠◈⬡✎✕⋯]/;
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

describe('sessions copy rules', () => {
  for (const lang of ['en', 'pl'] as const) {
    const readLocale = (name: string) =>
      JSON.parse(fs.readFileSync(path.join(localesDir, lang, `${name}.json`), 'utf8'));

    const sessions = readLocale('sessions');
    const voice = readLocale('voice');
    const datetime = readLocale('datetime');
    const report = readLocale('report');
    const common = readLocale('common');

    const entries = [
      ...collectStrings(sessions, `${lang}/sessions`),
      ...collectStrings(voice, `${lang}/voice`),
      ...collectStrings(datetime, `${lang}/datetime`),
      ...collectStrings(report, `${lang}/report`),
      ...collectStrings(common.conflict, `${lang}/common.conflict`),
    ];

    test(`${lang} sessions copy contains no forbidden symbols or emoji`, () => {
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
  }
});
