import fs from 'fs';
import path from 'path';

const appDir = path.join(__dirname, '..');
const localesDir = path.join(appDir, 'i18n', 'locales');

const FORBIDDEN_COPY = /[–—·;→←↑↓×›▶✓⚠◈⬡✎✕⋯]/;
const FORBIDDEN_GLYPHS = /[–—·→←↑↓×›▶✓⚠◈⬡✎✕⋯]/;
const EMOJI_RE = /\p{Extended_Pictographic}/u;

const stripComments = (source: string): string =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1');

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      walk(full, out);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function collectStrings(obj: unknown, prefix = ''): Array<{ key: string; value: string }> {
  if (typeof obj === 'string') return [{ key: prefix, value: obj }];
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) return [];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
    collectStrings(v, prefix ? `${prefix}.${k}` : k),
  );
}

const sources = walk(appDir).map((f) => ({ file: path.relative(appDir, f), text: fs.readFileSync(f, 'utf8') }));

describe('repo-wide copy rules for every locale file', () => {
  for (const lang of ['en', 'pl']) {
    const files = fs.readdirSync(path.join(localesDir, lang)).filter((f) => f.endsWith('.json'));
    const entries = files.flatMap((f) =>
      collectStrings(JSON.parse(fs.readFileSync(path.join(localesDir, lang, f), 'utf8')), `${lang}/${f}`),
    );

    test(`${lang} has no forbidden symbols, semicolons, dashes or emoji`, () => {
      const bad = entries.filter(({ value }) => FORBIDDEN_COPY.test(value) || EMOJI_RE.test(value));
      expect(bad).toEqual([]);
    });

    test(`${lang} has no spaced hyphen`, () => {
      const bad = entries.filter(({ value }) => value.includes(' - '));
      expect(bad).toEqual([]);
    });

    test(`${lang} taglines, deletion status plurals, and stats copy invariants hold`, () => {
      const readJson = (name: string) =>
        JSON.parse(fs.readFileSync(path.join(localesDir, lang, `${name}.json`), 'utf8'));

      const auth = readJson('auth');
      expect(auth.tagline).toBe(auth.tagline.toUpperCase());
      expect(auth.tagline).not.toBe(auth.signIn);

      const server = readJson('server');
      expect(server.tagline).toBe(server.tagline.toUpperCase());

      const onboarding = readJson('onboarding');
      expect(onboarding.welcome.tagline).toBe(onboarding.welcome.tagline.toUpperCase());

      const status = readJson('account').status;
      for (const form of ['One', 'Few', 'Many', 'Other']) {
        expect(status[`daysLeft${form}`]).toContain('{{count}}');
      }
      expect(Object.keys(status).some((k) => k.startsWith('daysLeft_'))).toBe(false);

      const statsEntries = collectStrings(readJson('stats'), `${lang}/stats`);
      expect(statsEntries.filter(({ value }) => value.includes('='))).toEqual([]);
    });
  }

  test('pl stats gameCount plural forms are all distinct', () => {
    const plStats = JSON.parse(fs.readFileSync(path.join(localesDir, 'pl', 'stats.json'), 'utf8'));
    expect(plStats.gameCountOne).not.toBe(plStats.gameCountFew);
    expect(plStats.gameCountFew).not.toBe(plStats.gameCountMany);
    expect(plStats.gameCountOne).not.toBe(plStats.gameCountMany);
  });
});

describe('repo-wide source rules', () => {
  test('no fontSize literal below 12', () => {
    const bad: string[] = [];
    for (const { file, text } of sources) {
      for (const m of stripComments(text).matchAll(/fontSize:\s*(-?\d+(?:\.\d+)?)/g)) {
        if (Number(m[1]) < 12) bad.push(`${file}: fontSize ${m[1]}`);
      }
    }
    expect(bad).toEqual([]);
  });

  test('no positive letterSpacing literal, caps tracking comes from capsLetterSpacing', () => {
    const bad: string[] = [];
    for (const { file, text } of sources) {
      for (const m of stripComments(text).matchAll(/letterSpacing:\s*(-?\d+(?:\.\d+)?)/g)) {
        if (Number(m[1]) > 0) bad.push(`${file}: letterSpacing ${m[1]}`);
      }
    }
    expect(bad).toEqual([]);
  });

  test('no dash, arrow, middle dot or decorative glyph or emoji in code outside comments', () => {
    const bad: string[] = [];
    for (const { file, text } of sources) {
      const stripped = stripComments(text);
      stripped.split('\n').forEach((line, i) => {
        if (FORBIDDEN_GLYPHS.test(line) || EMOJI_RE.test(line)) bad.push(`${file}:${i + 1}: ${line.trim()}`);
      });
    }
    expect(bad).toEqual([]);
  });

  test('colors.text3 is only used for decorative glyphs and cover placeholders', () => {
    const decorative = ['components/Cover.tsx', 'components/InfoButton.tsx', 'screens/GameDetailScreen.tsx'];
    const bad = sources
      .filter(({ text, file }) => text.includes('colors.text3') && !decorative.includes(file.replace(/\\/g, '/')))
      .map(({ file }) => file);
    expect(bad).toEqual([]);
  });

  test('empty states on Dashboard, Library, Trash and Stats share common.stateText', () => {
    for (const f of ['DashboardScreen', 'LibraryScreen', 'TrashScreen', 'StatsScreen']) {
      const src = sources.find((x) => x.file.replace(/\\/g, '/') === `screens/${f}.tsx`)!.text;
      expect(src).toContain('common.stateText');
      expect(src).not.toMatch(/\bemptyText:/);
    }
  });

  test('sheet primary action is flat: no fill or box border', () => {
    const src = sources.find((x) => x.file.replace(/\\/g, '/') === 'components/BottomSheet.tsx')!.text;
    const block = src.slice(src.indexOf('primaryRow: {'), src.indexOf('primaryRowText'));
    expect(block).not.toMatch(/backgroundColor|borderWidth:|rgba\(/);
  });

  test('Dashboard pending errors banner is flat', () => {
    const src = sources.find((x) => x.file.replace(/\\/g, '/') === 'screens/DashboardScreen.tsx')!.text;
    const block = src.slice(src.indexOf('errorBanner: {'), src.indexOf('errorTitle'));
    expect(block).not.toMatch(/backgroundColor|borderWidth:|borderRadius|warnTint/);
  });

  test('animations use the core Animated API only, no reanimated', () => {
    const bad = sources.filter(({ text }) => /react-native-reanimated/.test(text)).map(({ file }) => file);
    expect(bad).toEqual([]);
  });

  test('every RefreshControl takes the shared refreshColors', () => {
    const bad = sources
      .filter(({ text }) => text.includes('<RefreshControl') && !text.includes('{...refreshColors}'))
      .map(({ file }) => file);
    expect(bad).toEqual([]);
  });

  test('tappable rows on Stats, GameDetail, Trash and Settings use PressableScale', () => {
    for (const f of ['StatsScreen', 'GameDetailScreen', 'TrashScreen', 'SettingsScreen']) {
      const src = sources.find((x) => x.file.replace(/\\/g, '/') === `screens/${f}.tsx`)!.text;
      expect(src).toContain('<PressableScale');
    }
  });

  test('StatsScreen and stats components contain no bg2 card boxes', () => {
    const statsFiles = sources.filter(({ file }) => {
      const norm = file.replace(/\\/g, '/');
      return norm === 'screens/StatsScreen.tsx' || norm.startsWith('components/stats/');
    });
    expect(statsFiles.length).toBeGreaterThan(0);
    for (const { file, text } of statsFiles) {
      expect({ file, hasBg2: /backgroundColor:\s*colors\.bg2/.test(text) }).toEqual({ file, hasBg2: false });
    }
  });

  test('AuthScreen reuses Wordmark and main/gate screens use shared ScreenHeader', () => {
    const authSrc = sources.find((x) => x.file.replace(/\\/g, '/') === 'screens/AuthScreen.tsx')!.text;
    expect(authSrc).toContain('<Wordmark');
    expect(authSrc).not.toContain('splash-icon');

    for (const f of [
      'SettingsScreen',
      'TrashScreen',
      'DeleteAccountScreen',
      'PendingDeletionScreen',
      'DeletionScheduledScreen',
      'OfficialPolicyScreen',
    ]) {
      const src = sources.find((x) => x.file.replace(/\\/g, '/') === `screens/${f}.tsx`)!.text;
      expect(src).toContain('<ScreenHeader');
    }
  });
});
