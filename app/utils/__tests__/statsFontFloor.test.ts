import fs from 'fs';
import path from 'path';

const appDir = path.join(__dirname, '..', '..');

const FILES = [
  'screens/StatsScreen.tsx',
  'utils/statsFormat.ts',
];

const stripComments = (source: string): string =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

describe('stats UI font floor and cleanup', () => {
  test.each(FILES)('%s contains no fontSize numeric literal below 12', (relPath) => {
    const source = fs.readFileSync(path.join(appDir, relPath), 'utf8');
    const matches = [...source.matchAll(/fontSize:\s*(-?\d+(?:\.\d+)?)/g)];
    for (const match of matches) {
      expect(Number(match[1])).toBeGreaterThanOrEqual(12);
    }
  });

  test.each(FILES)('%s contains no banned glyph or dash characters outside comments', (relPath) => {
    const source = fs.readFileSync(path.join(appDir, relPath), 'utf8');
    const stripped = stripComments(source);
    expect(stripped).not.toMatch(/[›·×↑↓–—]/);
  });

  test.each(FILES)('%s does not reference colors.text3', (relPath) => {
    const source = fs.readFileSync(path.join(appDir, relPath), 'utf8');
    expect(source).not.toContain('colors.text3');
  });

  test.each(FILES)('%s only uses 0 or negative letterSpacing numeric literals', (relPath) => {
    const source = fs.readFileSync(path.join(appDir, relPath), 'utf8');
    const matches = [...source.matchAll(/letterSpacing:\s*(-?\d+(?:\.\d+)?)/g)];
    for (const match of matches) {
      expect(Number(match[1])).toBeLessThanOrEqual(0);
    }
  });

  test('StatsScreen.tsx contains no backgroundColor: colors.bg2 card boxes', () => {
    const source = fs.readFileSync(path.join(appDir, 'screens/StatsScreen.tsx'), 'utf8');
    expect(source).not.toMatch(/backgroundColor:\s*colors\.bg2/);
  });
});
