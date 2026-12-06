import { formatFieldDateTime, formatShortDate } from '../dateFormat';

describe('formatFieldDateTime', () => {
  const sample = new Date(2026, 10, 30, 19, 39, 18);

  test('formats en without seconds in 24h', () => {
    const out = formatFieldDateTime(sample, 'en');
    expect(out).toContain('30');
    expect(out).toContain('19:39');
    expect(out).not.toContain(':18');
    expect(out).toMatch(/,\s*19:39$/);
  });

  test('formats pl without seconds in 24h', () => {
    const out = formatFieldDateTime(sample, 'pl');
    expect(out).toContain('30');
    expect(out).toContain('19:39');
    expect(out).not.toContain(':18');
    expect(out).toMatch(/,\s*19:39$/);
  });
});

describe('formatShortDate', () => {
  test('formats day and short month without year', () => {
    const out = formatShortDate('2026-10-12T18:00:00.000Z', 'en');
    expect(out).toContain('12');
    expect(out).not.toContain('2026');
  });
});
