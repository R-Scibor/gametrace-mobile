import fs from 'fs';
import path from 'path';

const appDir = path.join(__dirname, '..', '..');

const FILES = [
  'screens/SettingsScreen.tsx',
  'screens/TrashScreen.tsx',
  'screens/DeleteAccountScreen.tsx',
  'components/TimezonePicker.tsx',
];

const stripComments = (source: string): string =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

const read = (relPath: string) => fs.readFileSync(path.join(appDir, relPath), 'utf8');

describe('settings UI font floor and cleanup', () => {
  test.each(FILES)('%s contains no fontSize numeric literal below 12', (relPath) => {
    for (const match of read(relPath).matchAll(/fontSize:\s*(-?\d+(?:\.\d+)?)/g)) {
      expect(Number(match[1])).toBeGreaterThanOrEqual(12);
    }
  });

  test.each(FILES)('%s contains no banned glyph or dash characters outside comments', (relPath) => {
    expect(stripComments(read(relPath))).not.toMatch(/[›·×↑↓→–—✓]/);
  });

  test.each(FILES)('%s does not reference colors.text3', (relPath) => {
    expect(read(relPath)).not.toContain('colors.text3');
  });

  test.each(FILES)('%s only uses 0 or negative letterSpacing numeric literals', (relPath) => {
    for (const match of read(relPath).matchAll(/letterSpacing:\s*(-?\d+(?:\.\d+)?)/g)) {
      expect(Number(match[1])).toBeLessThanOrEqual(0);
    }
  });

  test.each(FILES)('%s has no filled orangeDim, warnTint or dangerTint backgrounds', (relPath) => {
    expect(read(relPath)).not.toMatch(/backgroundColor:\s*colors\.(orangeDim|warnTint|dangerTint)/);
  });

  test.each(['screens/TrashScreen.tsx', 'screens/DeleteAccountScreen.tsx', 'components/TimezonePicker.tsx'])(
    '%s has no bg2 card backgrounds',
    (relPath) => {
      expect(read(relPath)).not.toMatch(/backgroundColor:\s*colors\.bg2/);
    },
  );

  test('SettingsScreen only keeps bg2 for the server dialog surface', () => {
    const matches = read('screens/SettingsScreen.tsx').match(/backgroundColor:\s*colors\.bg2/g) ?? [];
    expect(matches.length).toBeLessThanOrEqual(1);
  });

  test('Settings, Trash and DeleteAccount use the shared ScreenHeader', () => {
    for (const f of ['screens/SettingsScreen.tsx', 'screens/TrashScreen.tsx', 'screens/DeleteAccountScreen.tsx']) {
      expect(read(f)).toContain('<ScreenHeader');
    }
    expect(read('screens/TrashScreen.tsx')).toContain('onBack=');
    expect(read('screens/DeleteAccountScreen.tsx')).toContain('onBack=');
  });

  test('rows inside a section have no divider, hairlines only come from section headers', () => {
    for (const f of ['screens/SettingsScreen.tsx', 'screens/TrashScreen.tsx', 'screens/DeleteAccountScreen.tsx']) {
      expect(stripComments(read(f))).not.toMatch(/borderBottomWidth/);
    }
  });
});
