import fs from 'fs';
import path from 'path';

const FORBIDDEN_CHARS = /[–—·;→←⚠◈✕⋯]/;
const EMOJI_RE = /\p{Extended_Pictographic}/u;

const localesDir = path.join(__dirname, '..', 'locales');
const appDir = path.join(__dirname, '..', '..');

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

describe('gameDetail copy rules', () => {
  for (const lang of ['pl', 'en'] as const) {
    const gameDetail = JSON.parse(
      fs.readFileSync(path.join(localesDir, lang, 'gameDetail.json'), 'utf8'),
    );
    const entries = collectStrings(gameDetail, `${lang}/gameDetail`);

    test(`${lang} gameDetail copy contains no forbidden symbols or emoji`, () => {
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

describe('gameDetail screen source rules', () => {
  const source = fs.readFileSync(path.join(appDir, 'screens/GameDetailScreen.tsx'), 'utf8');

  test('contains no fontSize literal below 12', () => {
    const matches = [...source.matchAll(/fontSize:\s*(\d+)/g)];
    for (const match of matches) {
      expect(Number(match[1])).toBeGreaterThanOrEqual(12);
    }
  });

  test('contains no forbidden glyphs', () => {
    expect(source).not.toMatch(/[⋯←◈—]/);
  });
});
