import fs from 'fs';
import path from 'path';

const appDir = path.join(__dirname, '..', '..');

const FILES = [
  'components/DateTimeField.tsx',
  'components/DateTimeSheet.tsx',
  'components/ScreenHeader.tsx',
  'components/GamePicker.tsx',
  'components/ConflictSheet.tsx',
  'components/BottomSheet.tsx',
];

describe('session UI font floor', () => {
  test.each(FILES)('%s contains no fontSize numeric literal below 12', (relPath) => {
    const source = fs.readFileSync(path.join(appDir, relPath), 'utf8');
    const matches = [...source.matchAll(/fontSize:\s*(\d+)/g)];
    for (const match of matches) {
      expect(Number(match[1])).toBeGreaterThanOrEqual(12);
    }
  });
});
