import fs from 'fs';
import path from 'path';

const FORBIDDEN_CHARS = /[–—·;→←⚠◈⬡✎]/;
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

describe('dashboard copy rules', () => {
  for (const lang of ['pl', 'en'] as const) {
    const dashboard = JSON.parse(
      fs.readFileSync(path.join(localesDir, lang, 'dashboard.json'), 'utf8'),
    );
    const onboarding = JSON.parse(
      fs.readFileSync(path.join(localesDir, lang, 'onboarding.json'), 'utf8'),
    );
    const common = JSON.parse(
      fs.readFileSync(path.join(localesDir, lang, 'common.json'), 'utf8'),
    );

    const entries = [
      ...collectStrings(dashboard, `${lang}/dashboard`),
      ...collectStrings(onboarding.getStarted, `${lang}/onboarding.getStarted`),
      { key: `${lang}/common.sample.cta`, value: common.sample.cta as string },
      { key: `${lang}/common.stale.message`, value: common.stale.message as string },
    ];

    test(`${lang} dashboard copy contains no forbidden symbols or emoji`, () => {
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

describe('dashboard font sizes', () => {
  const targetFiles = [
    'screens/DashboardScreen.tsx',
    'components/HeroSpotlight.tsx',
    'components/RecentSessionRow.tsx',
    'components/GetStartedCard.tsx',
    'components/SamplePreviewBanner.tsx',
    'components/StaleBanner.tsx',
  ];

  test.each(targetFiles)('%s contains no fontSize literal below 12', (relPath) => {
    const source = fs.readFileSync(path.join(appDir, relPath), 'utf8');
    const matches = [...source.matchAll(/fontSize:\s*(\d+)/g)];
    for (const match of matches) {
      const size = Number(match[1]);
      expect(size).toBeGreaterThanOrEqual(12);
    }
  });
});
