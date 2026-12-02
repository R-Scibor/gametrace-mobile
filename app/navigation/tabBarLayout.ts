import enCommon from '../i18n/locales/en/common.json';
import plCommon from '../i18n/locales/pl/common.json';
import { fs } from '../theme/typography';

export const TAB_BAR_CONTENT_HEIGHT = 72;
export const TAB_ICON_SIZE = 28;
export const TAB_COUNT = 5;
export const TAB_REFERENCE_WIDTH = 360;
export const TAB_INNER_WIDTH = Math.floor(TAB_REFERENCE_WIDTH / TAB_COUNT) - 8;
// AppTabBar uses 2dp horizontal padding per side (4dp total), giving 68dp inner width on a 360dp screen.
export const TAB_ACTUAL_INNER_WIDTH = Math.floor(TAB_REFERENCE_WIDTH / TAB_COUNT) - 4;

const AVG_GLYPH_WIDTH_FACTOR = 0.52;

/**
 * Estimates whether a single-line tab label fits inside `tabInnerWidth` using
 * a conservative average glyph width of `0.55 * fontSize`.
 */
export function tabLabelFits(
  label: string,
  fontSize: number,
  tabInnerWidth: number = TAB_INNER_WIDTH,
): boolean {
  return label.length * fontSize * AVG_GLYPH_WIDTH_FACTOR <= tabInnerWidth;
}

export const NAV_LABELS: readonly string[] = [
  ...Object.values(enCommon.nav),
  ...Object.values(plCommon.nav),
];

// 13px DM Sans Medium fits every EN/PL nav label in TAB_ACTUAL_INNER_WIDTH (68dp).
// 14px does not ("Ustawienia" and "Dashboard" overflow).
export const TAB_LABEL_SIZE: number = NAV_LABELS.every((label) =>
  tabLabelFits(label, fs.sm, TAB_ACTUAL_INNER_WIDTH),
)
  ? fs.sm
  : fs.xs;
