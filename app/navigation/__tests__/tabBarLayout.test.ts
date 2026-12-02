import enCommon from '../../i18n/locales/en/common.json';
import plCommon from '../../i18n/locales/pl/common.json';
import { fs } from '../../theme/typography';
import {
  TAB_ACTUAL_INNER_WIDTH,
  TAB_BAR_CONTENT_HEIGHT,
  TAB_ICON_SIZE,
  TAB_INNER_WIDTH,
  TAB_LABEL_SIZE,
  tabLabelFits,
} from '../tabBarLayout';

describe('tabBarLayout', () => {
  it('keeps content height at 72 and icon size at 28', () => {
    expect(TAB_BAR_CONTENT_HEIGHT).toBe(72);
    expect(TAB_ICON_SIZE).toBe(28);
  });

  it('chooses fs.sm (13): every EN/PL label fits the 68dp inner tab, 14 does not', () => {
    expect(tabLabelFits(plCommon.nav.settings, fs.sm, TAB_ACTUAL_INNER_WIDTH)).toBe(true);
    expect(tabLabelFits(enCommon.nav.dashboard, fs.sm, TAB_ACTUAL_INNER_WIDTH)).toBe(true);
    expect(tabLabelFits(plCommon.nav.settings, fs.md, TAB_ACTUAL_INNER_WIDTH)).toBe(false);
    expect(TAB_LABEL_SIZE).toBe(fs.sm);
    expect(TAB_LABEL_SIZE).toBeGreaterThanOrEqual(12);
  });

  it('fits every EN and PL nav label within the tab inner width at TAB_LABEL_SIZE', () => {
    const allLabels = [
      ...Object.values(enCommon.nav),
      ...Object.values(plCommon.nav),
    ];

    for (const label of allLabels) {
      expect(tabLabelFits(label, TAB_LABEL_SIZE, TAB_ACTUAL_INNER_WIDTH)).toBe(true);
    }
  });

  it('uses a 0.52 * fontSize glyph width estimate', () => {
    expect(tabLabelFits('Add', 13, TAB_INNER_WIDTH)).toBe(true);
    expect(tabLabelFits('Dashboard', 13, TAB_INNER_WIDTH)).toBe(true);
    expect(tabLabelFits('Ustawienia', 14, TAB_ACTUAL_INNER_WIDTH)).toBe(false);
  });
});
