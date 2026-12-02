import { getDefaultSortOrder, toggleOrder, tabQuery } from '../librarySort';

describe('getDefaultSortOrder', () => {
  test('returns asc for name and desc for playtime and last_played', () => {
    expect(getDefaultSortOrder('name')).toBe('asc');
    expect(getDefaultSortOrder('playtime')).toBe('desc');
    expect(getDefaultSortOrder('last_played')).toBe('desc');
  });
});

describe('toggleOrder', () => {
  test('flips between asc and desc', () => {
    expect(toggleOrder('asc')).toBe('desc');
    expect(toggleOrder('desc')).toBe('asc');
  });
});

describe('tabQuery', () => {
  test('maps each tab to its query parameters', () => {
    expect(tabQuery('all')).toEqual({});
    expect(tabQuery('review')).toEqual({ status: 'NEEDS_REVIEW' });
    expect(tabQuery('other')).toEqual({ inLibrary: false });
  });
});
