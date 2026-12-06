import {
  companyCountKey,
  formatBucketLabel,
  formatHours,
  formatHoursShort,
  periodDelta,
} from '../statsFormat';

describe('formatHours', () => {
  test('formats 0 seconds as 0h', () => {
    expect(formatHours(0)).toBe('0h');
  });

  test('formats 59 minutes without hours as 0h 59m', () => {
    expect(formatHours(59 * 60)).toBe('0h 59m');
  });

  test('formats exact hours without trailing minutes', () => {
    expect(formatHours(3 * 3600)).toBe('3h');
  });

  test('formats hours and minutes', () => {
    expect(formatHours(2 * 3600 + 15 * 60)).toBe('2h 15m');
  });
});

describe('formatHoursShort', () => {
  test('formats 0 seconds as 0.0h', () => {
    expect(formatHoursShort(0)).toBe('0.0h');
  });

  test('formats 59 minutes with one decimal', () => {
    expect(formatHoursShort(59 * 60)).toBe('1.0h');
  });

  test('formats sub-10h with one decimal', () => {
    expect(formatHoursShort(4.1 * 3600)).toBe('4.1h');
  });

  test('rounds 10h+ and >= 9.95h to whole hours', () => {
    expect(formatHoursShort(35900)).toBe('10h');
    expect(formatHoursShort(10 * 3600)).toBe('10h');
    expect(formatHoursShort(11.6 * 3600)).toBe('12h');
  });
});

describe('periodDelta', () => {
  test('returns null when previous <= 0', () => {
    expect(periodDelta(100, 0)).toBeNull();
    expect(periodDelta(100, -50)).toBeNull();
  });

  test('formats upward delta with ASCII plus and no arrow or dot', () => {
    const res = periodDelta(152, 100);
    expect(res).toEqual({ text: '+52%', up: true });
    expect(res?.text).not.toMatch(/[↑↓·]/);
  });

  test('formats downward delta with ASCII hyphen and no arrow or dot', () => {
    const res = periodDelta(81, 100);
    expect(res).toEqual({ text: '-19%', up: false });
    expect(res?.text).not.toMatch(/[↑↓·]/);
  });

  test('treats 0% change and sub-0.5% negative deltas as up and +0%', () => {
    expect(periodDelta(100, 100)).toEqual({ text: '+0%', up: true });
    expect(periodDelta(999, 1000)).toEqual({ text: '+0%', up: true });
  });
});

describe('formatBucketLabel', () => {
  test('formats day bucket as DD.MM', () => {
    expect(formatBucketLabel('day', '2026-04-05T12:00:00', 'en')).toBe('05.04');
  });

  test('formats week bucket with ASCII " - " and no en dash', () => {
    const out = formatBucketLabel('week', '2026-04-06T12:00:00', 'en');
    expect(out).toBe('06.04 - 12.04');
    expect(out).toContain(' - ');
    expect(out).not.toContain('–');
  });

  test('formats week bucket crossing a month boundary', () => {
    const out = formatBucketLabel('week', '2026-03-29T12:00:00', 'en');
    expect(out).toBe('29.03 - 04.04');
    expect(out).toContain(' - ');
    expect(out).not.toContain('–');
  });

  test('formats date-only YYYY-MM-DD buckets without UTC day/month shift', () => {
    const localMar1 = new Date(2026, 2, 1);
    expect(formatBucketLabel('day', '2026-03-01', 'en')).toBe('01.03');
    expect(formatBucketLabel('week', '2026-03-01', 'en')).toBe('01.03 - 07.03');
    expect(formatBucketLabel('month', '2026-03-01', 'en')).toBe(
      localMar1.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }),
    );
  });

  test('formats month bucket using locale short month and year', () => {
    const sample = new Date('2026-03-01T12:00:00');
    expect(formatBucketLabel('month', '2026-03-01T12:00:00', 'en')).toBe(
      sample.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }),
    );
    expect(formatBucketLabel('month', '2026-03-01T12:00:00', 'pl')).toBe(
      sample.toLocaleDateString('pl-PL', { month: 'short', year: 'numeric' }),
    );
  });
});

describe('companyCountKey', () => {
  test('maps English counts', () => {
    expect(companyCountKey('en', 1)).toBe('gameCountOne');
    expect(companyCountKey('en', 2)).toBe('gameCountOther');
  });

  test('maps Polish counts', () => {
    expect(companyCountKey('pl', 1)).toBe('gameCountOne');
    expect(companyCountKey('pl', 2)).toBe('gameCountFew');
    expect(companyCountKey('pl', 4)).toBe('gameCountFew');
    expect(companyCountKey('pl', 5)).toBe('gameCountMany');
    expect(companyCountKey('pl', 12)).toBe('gameCountMany');
    expect(companyCountKey('pl', 22)).toBe('gameCountFew');
    expect(companyCountKey('pl', 25)).toBe('gameCountMany');
  });
});
