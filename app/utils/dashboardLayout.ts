export const ROW_MIN = 76;
export const ROW_MAX = 96;
export const ROW_GAP = 1;
export const MIN_VISIBLE_ROWS = 3;
/** Breathing room kept below the last row, above the tab bar. */
export const LIST_BOTTOM_PADDING = 12;

const HERO_MIN = 112;
const HERO_MAX = 148;
/** Small inset so the cover sits almost flush with the row, 3:4 portrait. */
const COVER_INSET = 2;
const COVER_ASPECT = 3 / 4;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export interface RecentLayout {
  visibleCount: number;
  rowHeight: number;
}

export const computeRecentLayout = (
  availableHeight: number,
  sessionCount: number,
): RecentLayout => {
  if (!Number.isFinite(sessionCount) || sessionCount <= 0) {
    return { visibleCount: 0, rowHeight: ROW_MIN };
  }
  if (!Number.isFinite(availableHeight) || availableHeight <= 0) {
    return {
      visibleCount: Math.min(sessionCount, MIN_VISIBLE_ROWS),
      rowHeight: ROW_MIN,
    };
  }

  const capacity = Math.floor((availableHeight + ROW_GAP) / (ROW_MIN + ROW_GAP));
  const visibleCount = Math.min(sessionCount, Math.max(capacity, MIN_VISIBLE_ROWS));
  const rawRowHeight = Math.floor((availableHeight + ROW_GAP) / visibleCount) - ROW_GAP;
  const rowHeight = clamp(rawRowHeight, ROW_MIN, ROW_MAX);

  return { visibleCount, rowHeight };
};

export const coverSizeForRow = (rowHeight: number): { width: number; height: number } => {
  const height = Math.max(0, rowHeight - 2 * COVER_INSET);
  const width = Math.round(height * COVER_ASPECT);
  return { width, height };
};

export const heroHeightFor = (windowHeight: number): number => {
  if (!Number.isFinite(windowHeight)) {
    return HERO_MIN;
  }
  return clamp(Math.round(windowHeight * 0.14), HERO_MIN, HERO_MAX);
};

/** Below this window width the hero has no room for the average session next to total and sessions. */
export const HERO_AVG_MIN_WIDTH = 400;
export const showHeroAvg = (windowWidth: number): boolean =>
  !Number.isFinite(windowWidth) || windowWidth >= HERO_AVG_MIN_WIDTH;
