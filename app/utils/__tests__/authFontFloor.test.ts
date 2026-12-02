import fs from 'fs';
import path from 'path';

const appDir = path.join(__dirname, '..', '..');

const FILES = [
  'screens/WelcomeScreen.tsx',
  'screens/AuthScreen.tsx',
  'screens/CustomServerScreen.tsx',
  'screens/OfficialPolicyScreen.tsx',
  'screens/PendingDeletionScreen.tsx',
  'screens/DeletionScheduledScreen.tsx',
  'components/Wordmark.tsx',
  'components/PolicyBody.tsx',
  'components/PolicyLink.tsx',
];

const stripComments = (source: string): string =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

const read = (relPath: string) => fs.readFileSync(path.join(appDir, relPath), 'utf8');

describe('first-run and logged-out UI font floor and cleanup', () => {
  test.each(FILES)('%s contains no fontSize numeric literal below 12', (relPath) => {
    for (const match of read(relPath).matchAll(/fontSize:\s*(-?\d+(?:\.\d+)?)/g)) {
      expect(Number(match[1])).toBeGreaterThanOrEqual(12);
    }
  });

  test.each(FILES)('%s has no banned glyphs or dashes outside comments', (relPath) => {
    expect(stripComments(read(relPath))).not.toMatch(/[›·×↑↓→←–—▶]|\p{Extended_Pictographic}/u);
  });

  test.each(FILES)('%s does not reference colors.text3', (relPath) => {
    expect(read(relPath)).not.toContain('colors.text3');
  });

  test.each(FILES)('%s only uses 0 or negative letterSpacing numeric literals', (relPath) => {
    for (const match of read(relPath).matchAll(/letterSpacing:\s*(-?\d+(?:\.\d+)?)/g)) {
      expect(Number(match[1])).toBeLessThanOrEqual(0);
    }
  });

  test.each(FILES)('%s has no bg2 card backgrounds', (relPath) => {
    expect(read(relPath)).not.toMatch(/backgroundColor:\s*colors\.bg2/);
  });

  test('AuthScreen reuses Wordmark instead of its own logo block', () => {
    const source = read('screens/AuthScreen.tsx');
    expect(source).toContain('<Wordmark');
    expect(source).not.toContain('splash-icon');
  });

  test('deletion gate screens use the shared ScreenHeader and plural keys', () => {
    for (const f of ['screens/PendingDeletionScreen.tsx', 'screens/DeletionScheduledScreen.tsx']) {
      const source = read(f);
      expect(source).toContain('<ScreenHeader');
      expect(source).toContain('pluralForm');
    }
    expect(read('screens/OfficialPolicyScreen.tsx')).toContain('<ScreenHeader');
  });
});
