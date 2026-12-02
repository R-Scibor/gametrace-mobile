import React from 'react';
import { AccessibilityInfo, Animated, StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import plCommon from '../../i18n/locales/pl/common.json';
import { colors } from '../../theme/colors';
import { bodyFont } from '../../theme/fonts';
import AppTabBar from '../AppTabBar';
import {
  TAB_BAR_CONTENT_HEIGHT,
  TAB_ICON_SIZE,
  TAB_LABEL_SIZE,
} from '../tabBarLayout';

const ROUTES = [
  { key: 'Dashboard-1', name: 'Dashboard', label: plCommon.nav.dashboard },
  { key: 'Library-1', name: 'Library', label: plCommon.nav.library },
  { key: 'AddSession-1', name: 'AddSession', label: plCommon.nav.addSession },
  { key: 'Stats-1', name: 'Stats', label: plCommon.nav.stats },
  { key: 'Settings-1', name: 'Settings', label: plCommon.nav.settings },
] as const;

function buildProps(index = 0): BottomTabBarProps {
  const iconSpy = jest.fn();
  const state = {
    index,
    key: 'tab-state',
    routeNames: ROUTES.map((r) => r.name),
    routes: ROUTES.map((r) => ({ key: r.key, name: r.name, params: undefined })),
    type: 'tab',
    stale: false,
    history: [{ type: 'route', key: ROUTES[index].key }],
  } as unknown as BottomTabBarProps['state'];

  const descriptors = Object.fromEntries(
    ROUTES.map((r) => [
      r.key,
      {
        route: { key: r.key, name: r.name, params: undefined },
        navigation: {} as never,
        render: () => null,
        options: {
          tabBarLabel: r.label,
          tabBarIcon: (args: { focused: boolean; color: string; size: number }) => {
            iconSpy(r.name, args);
            return null;
          },
        },
      },
    ]),
  ) as unknown as BottomTabBarProps['descriptors'];

  const navigation = {
    navigate: jest.fn(),
    emit: jest.fn(() => ({ defaultPrevented: false })),
  } as unknown as BottomTabBarProps['navigation'];

  const insets = { top: 0, right: 0, bottom: 20, left: 0 };

  return { state, descriptors, navigation, insets };
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.restoreAllMocks();
});

afterEach(() => {
  jest.useRealTimers();
});

test('renders all 5 Polish nav labels, tab roles, selected state, height, and label typography', async () => {
  const props = buildProps(0);
  const { getAllByRole, getByTestId, getAllByText, queryByTestId } = await render(<AppTabBar {...props} />);

  const expectedLabels = ['Dashboard', 'Biblioteka', 'Dodaj', 'Statystyki', 'Ustawienia'];
  for (const label of expectedLabels) {
    // Active and inactive colors are two stacked texts used for a crossfade.
    const labelNodes = getAllByText(label);
    expect(labelNodes).toHaveLength(2);
    const colorsFound = new Set(
      labelNodes.map((node) => StyleSheet.flatten(node.props.style).color),
    );
    expect(colorsFound).toEqual(new Set([colors.orange, colors.text2]));
    for (const labelNode of labelNodes) {
      const flatLabelStyle = StyleSheet.flatten(labelNode.props.style);
      expect(flatLabelStyle.fontSize).toBe(TAB_LABEL_SIZE);
      expect(flatLabelStyle.fontSize).toBeGreaterThanOrEqual(12);
      expect(flatLabelStyle.fontFamily).toBe(bodyFont.medium);
      expect(flatLabelStyle.letterSpacing).toBe(0);
    }
  }

  const tabs = getAllByRole('tab');
  expect(tabs).toHaveLength(5);
  expect(tabs[0].props.accessibilityState).toEqual({ selected: true });
  for (let i = 1; i < tabs.length; i += 1) {
    expect(tabs[i].props.accessibilityState).toEqual({ selected: false });
  }

  const bar = getByTestId('app-tab-bar');
  expect(bar.props.accessibilityRole).toBe('tablist');
  const flatBarStyle = StyleSheet.flatten(bar.props.style);
  expect(flatBarStyle.height).toBe(TAB_BAR_CONTENT_HEIGHT + 20);
  expect(flatBarStyle.backgroundColor).toBe(colors.bg2);
  expect(queryByTestId('tab-pill')).toBeNull();
});

test('updates selected tab when state index changes from 0 to 2 and skips double-push on focused press', async () => {
  const props0 = buildProps(0);
  const { getAllByRole, rerender } = await render(<AppTabBar {...props0} />);

  const tabsInitial = getAllByRole('tab');
  await fireEvent.press(tabsInitial[0]);
  expect(props0.navigation.emit).toHaveBeenCalledWith({
    type: 'tabPress',
    target: 'Dashboard-1',
    canPreventDefault: true,
  });
  expect(props0.navigation.navigate).not.toHaveBeenCalled();

  await fireEvent.press(tabsInitial[2]);
  expect(props0.navigation.navigate).toHaveBeenCalledWith('AddSession', undefined);

  const props2 = buildProps(2);
  await rerender(<AppTabBar {...props2} />);
  jest.runAllTimers();

  const tabsAfter = getAllByRole('tab');
  expect(tabsAfter[0].props.accessibilityState).toEqual({ selected: false });
  expect(tabsAfter[2].props.accessibilityState).toEqual({ selected: true });
});

test('passes TAB_ICON_SIZE and active/inactive colors to tabBarIcon', async () => {
  const props = buildProps(0);
  const spy = jest.spyOn(props.descriptors['Dashboard-1'].options, 'tabBarIcon' as never);
  const libSpy = jest.spyOn(props.descriptors['Library-1'].options, 'tabBarIcon' as never);

  await render(<AppTabBar {...props} />);

  expect(spy).toHaveBeenCalledWith({
    focused: true,
    color: colors.orange,
    size: TAB_ICON_SIZE,
  });
  expect(spy).toHaveBeenCalledWith({
    focused: true,
    color: colors.text2,
    size: TAB_ICON_SIZE,
  });
  expect(libSpy).toHaveBeenCalledWith({
    focused: false,
    color: colors.orange,
    size: TAB_ICON_SIZE,
  });
  expect(libSpy).toHaveBeenCalledWith({
    focused: false,
    color: colors.text2,
    size: TAB_ICON_SIZE,
  });
});

test.each([true, false])(
  'renders and switches tabs cleanly when AccessibilityInfo.isReduceMotionEnabled resolves %s',
  async (reduceMotion) => {
    const removeMock = jest.fn();
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValue(reduceMotion);
    jest
      .spyOn(AccessibilityInfo, 'addEventListener')
      .mockReturnValue({ remove: removeMock } as never);
    const springSpy = jest.spyOn(Animated, 'spring');

    const props0 = buildProps(0);
    const { rerender, unmount } = await render(<AppTabBar {...props0} />);

    // No animation on first mount.
    expect(springSpy).not.toHaveBeenCalled();

    const props2 = buildProps(2);
    await rerender(<AppTabBar {...props2} />);
    jest.runAllTimers();

    if (reduceMotion) {
      expect(springSpy).not.toHaveBeenCalled();
    } else {
      expect(springSpy).toHaveBeenCalled();
    }

    await unmount();
    expect(removeMock).toHaveBeenCalled();
  },
);
