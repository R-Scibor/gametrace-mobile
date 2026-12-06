import { fs } from '../theme/typography';

export const TAB_BAR_CONTENT_HEIGHT = 58;
export const TAB_ICON_SIZE = 22;
export const TAB_COUNT = 5;
export const TAB_REFERENCE_WIDTH = 360;
// AppTabBar uses 2dp horizontal padding per side (4dp total), giving 68dp inner width on a 360dp screen.
export const TAB_ACTUAL_INNER_WIDTH = Math.floor(TAB_REFERENCE_WIDTH / TAB_COUNT) - 4;

// 12px DM Sans Medium fits every EN/PL nav label with room to spare in TAB_ACTUAL_INNER_WIDTH (68dp).
export const TAB_LABEL_SIZE = fs.xs;

const AVG_GLYPH_WIDTH_FACTOR = 0.52;

/**
 * Estimates whether a single-line tab label fits inside `tabInnerWidth` using
 * a conservative average glyph width of `0.52 * fontSize`.
 */
export function tabLabelFits(
  label: string,
  fontSize: number,
  tabInnerWidth: number = TAB_ACTUAL_INNER_WIDTH,
): boolean {
  return label.length * fontSize * AVG_GLYPH_WIDTH_FACTOR <= tabInnerWidth;
}
