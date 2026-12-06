import {
  MIN_VISIBLE_ROWS,
  ROW_GAP,
  ROW_MAX,
  ROW_MIN,
  computeRecentLayout,
  coverSizeForRow,
  heroHeightFor,
  showHeroAvg,
} from '../dashboardLayout';

describe('computeRecentLayout', () => {
  it('shows 3 rows on small screens and clamps to ROW_MIN when tight', () => {
    const at200 = computeRecentLayout(200, 10);
    expect(at200.visibleCount).toBe(MIN_VISIBLE_ROWS);
    expect(at200.rowHeight).toBe(66);

    const tiny = computeRecentLayout(140, 10);
    expect(tiny).toEqual({ visibleCount: MIN_VISIBLE_ROWS, rowHeight: ROW_MIN });
  });

  it('computes 8 visible rows between ROW_MIN and ROW_MAX on a realistic phone', () => {
    const layout = computeRecentLayout(500, 12);
    expect(layout.visibleCount).toBe(8);
    expect(layout.rowHeight).toBeGreaterThanOrEqual(ROW_MIN);
    expect(layout.rowHeight).toBeLessThanOrEqual(ROW_MAX);
    expect(layout.rowHeight).toBe(61);
  });

  it('caps row height at ROW_MAX on a tall tablet with few sessions', () => {
    expect(computeRecentLayout(1100, 5)).toEqual({
      visibleCount: 5,
      rowHeight: ROW_MAX,
    });
  });

  it('returns 0 visible rows when sessionCount is 0 or negative', () => {
    expect(computeRecentLayout(500, 0)).toEqual({ visibleCount: 0, rowHeight: ROW_MIN });
    expect(computeRecentLayout(500, -2)).toEqual({ visibleCount: 0, rowHeight: ROW_MIN });
  });

  it('falls back to min(sessionCount, MIN_VISIBLE_ROWS) at ROW_MIN for unmeasured or non-positive height', () => {
    expect(computeRecentLayout(0, 10)).toEqual({ visibleCount: 3, rowHeight: ROW_MIN });
    expect(computeRecentLayout(0, 2)).toEqual({ visibleCount: 2, rowHeight: ROW_MIN });
    expect(computeRecentLayout(-50, 5)).toEqual({ visibleCount: 3, rowHeight: ROW_MIN });
    expect(computeRecentLayout(Number.NaN, 5)).toEqual({ visibleCount: 3, rowHeight: ROW_MIN });
    expect(computeRecentLayout(Number.POSITIVE_INFINITY, 5)).toEqual({
      visibleCount: 3,
      rowHeight: ROW_MIN,
    });
  });

  it('keeps rowHeight in [ROW_MIN, ROW_MAX] and fits within availableHeight when capacity >= MIN_VISIBLE_ROWS', () => {
    for (let height = 0; height <= 1400; height += 50) {
      for (let count = 0; count <= 12; count += 1) {
        const { visibleCount, rowHeight } = computeRecentLayout(height, count);
        expect(rowHeight).toBeGreaterThanOrEqual(ROW_MIN);
        expect(rowHeight).toBeLessThanOrEqual(ROW_MAX);

        if (count === 0) {
          expect(visibleCount).toBe(0);
          continue;
        }

        const capacity = Math.floor((height + ROW_GAP) / (ROW_MIN + ROW_GAP));
        if (height > 0 && capacity >= MIN_VISIBLE_ROWS) {
          const renderedHeight = visibleCount * rowHeight + (visibleCount - 1) * ROW_GAP;
          expect(renderedHeight).toBeLessThanOrEqual(height);
        }
      }
    }
  });
});

describe('coverSizeForRow', () => {
  it('uses nearly the full row height and a 3:4 portrait cover ratio', () => {
    expect(coverSizeForRow(ROW_MIN)).toEqual({ width: 42, height: 56 });
    expect(coverSizeForRow(68)).toEqual({ width: 48, height: 64 });
    expect(coverSizeForRow(ROW_MAX)).toEqual({ width: 60, height: 80 });
  });
});

describe('heroHeightFor', () => {
  it('computes 14% of windowHeight clamped to [112, 148]', () => {
    expect(heroHeightFor(600)).toBe(112);
    expect(heroHeightFor(960)).toBe(134);
    expect(heroHeightFor(1400)).toBe(148);
  });
});

describe('showHeroAvg', () => {
  test('hides the average session on narrow phones and keeps it from 400 wide', () => {
    expect(showHeroAvg(360)).toBe(false);
    expect(showHeroAvg(399)).toBe(false);
    expect(showHeroAvg(400)).toBe(true);
    expect(showHeroAvg(411)).toBe(true);
  });
});
