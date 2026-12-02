import { useEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import {
  AccessibilityInfo,
  Animated,
  LayoutChangeEvent,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { colors } from '../theme/colors';
import { bodyFont } from '../theme/fonts';
import {
  TAB_BAR_CONTENT_HEIGHT,
  TAB_ICON_SIZE,
  TAB_LABEL_SIZE,
} from './tabBarLayout';

const PILL_WIDTH = 52;
const PILL_HEIGHT = 36;
const PILL_RADIUS = 16;
const ACTIVE_ICON_SCALE = 1.08;
const ACTIVE_ICON_OFFSET_Y = -2;
// colors.orange (#ff7a1a) at 0.16 opacity
const PILL_BG = 'rgba(255, 122, 26, 0.16)';

// Quick ~240ms settling time with subtle spring feel and no toy bounce.
const SPRING_CONFIG = {
  stiffness: 320,
  damping: 28,
  mass: 1,
  useNativeDriver: true,
} as const;

function computePillX(index: number, barWidth: number, routeCount: number): number {
  const count = Math.max(1, routeCount);
  const tabWidth = barWidth / count;
  return (index + 0.5) * tabWidth - PILL_WIDTH / 2;
}

type TabItemProps = {
  isFocused: boolean;
  label: string;
  accessibilityLabel: string;
  testID?: string;
  color: string;
  icon: ReactNode;
  reduceMotionRef: RefObject<boolean>;
  onPress: () => void;
  onLongPress: () => void;
};

function TabItem({
  isFocused,
  label,
  accessibilityLabel,
  testID,
  color,
  icon,
  reduceMotionRef,
  onPress,
  onLongPress,
}: TabItemProps) {
  const focusAnim = useRef(new Animated.Value(isFocused ? 1 : 0)).current;
  const prevFocusedRef = useRef(isFocused);

  useEffect(() => {
    if (prevFocusedRef.current === isFocused) {
      return;
    }
    prevFocusedRef.current = isFocused;
    const toValue = isFocused ? 1 : 0;

    if (reduceMotionRef.current) {
      focusAnim.setValue(toValue);
      return;
    }

    Animated.spring(focusAnim, {
      toValue,
      ...SPRING_CONFIG,
    }).start();
  }, [isFocused, focusAnim, reduceMotionRef]);

  const scale = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, ACTIVE_ICON_SCALE],
  });
  const translateY = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, ACTIVE_ICON_OFFSET_Y],
  });

  return (
    <TouchableOpacity
      accessibilityRole="tab"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: isFocused }}
      testID={testID}
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.75}
      style={styles.tab}
    >
      <View style={styles.iconSlot}>
        <Animated.View style={{ transform: [{ scale }, { translateY }] }}>
          {icon}
        </Animated.View>
      </View>
      <Text numberOfLines={1} style={[styles.label, { color }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

/**
 * Custom bottom tab bar with a sliding active-icon pill and reduced-motion support.
 */
export default function AppTabBar({
  state,
  descriptors,
  navigation,
  insets,
}: BottomTabBarProps) {
  const { width: windowWidth } = useWindowDimensions();
  const [barWidth, setBarWidth] = useState(windowWidth);
  const reduceMotionRef = useRef(false);

  const pillX = useRef(
    new Animated.Value(computePillX(state.index, barWidth, state.routes.length)),
  ).current;
  const prevIndexRef = useRef(state.index);
  const prevWidthRef = useRef(barWidth);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((enabled) => {
        if (mounted) {
          reduceMotionRef.current = Boolean(enabled);
        }
      })
      .catch(() => {});

    const subscription = AccessibilityInfo.addEventListener?.(
      'reduceMotionChanged',
      (enabled) => {
        reduceMotionRef.current = Boolean(enabled);
      },
    );

    return () => {
      mounted = false;
      subscription?.remove?.();
    };
  }, []);

  useEffect(() => {
    const targetX = computePillX(state.index, barWidth, state.routes.length);
    const indexChanged = prevIndexRef.current !== state.index;
    const widthChanged = prevWidthRef.current !== barWidth;
    prevIndexRef.current = state.index;
    prevWidthRef.current = barWidth;

    if (!indexChanged && !widthChanged) {
      return;
    }

    if (!indexChanged || reduceMotionRef.current) {
      pillX.setValue(targetX);
      return;
    }

    Animated.spring(pillX, {
      toValue: targetX,
      ...SPRING_CONFIG,
    }).start();
  }, [state.index, state.routes.length, barWidth, pillX]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth > 0 && nextWidth !== barWidth) {
      setBarWidth(nextWidth);
    }
  };

  return (
    <View
      testID="app-tab-bar"
      accessibilityRole="tablist"
      onLayout={handleLayout}
      style={[
        styles.bar,
        {
          height: TAB_BAR_CONTENT_HEIGHT + insets.bottom,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.pill,
          { transform: [{ translateX: pillX }] },
        ]}
      />
      {state.routes.map((route, index) => {
        const descriptor = descriptors[route.key];
        const options = descriptor?.options ?? {};
        const isFocused = state.index === index;

        const activeColor = options.tabBarActiveTintColor ?? colors.orange;
        const inactiveColor = options.tabBarInactiveTintColor ?? colors.text2;
        const color = isFocused ? activeColor : inactiveColor;

        const label =
          typeof options.tabBarLabel === 'string'
            ? options.tabBarLabel
            : typeof options.title === 'string'
              ? options.title
              : route.name;

        const accessibilityLabel = options.tabBarAccessibilityLabel ?? label;

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name, route.params);
          }
        };

        const onLongPress = () => {
          navigation.emit({
            type: 'tabLongPress',
            target: route.key,
          });
        };

        const icon = options.tabBarIcon?.({
          focused: isFocused,
          color,
          size: TAB_ICON_SIZE,
        });

        return (
          <TabItem
            key={route.key}
            isFocused={isFocused}
            label={label}
            accessibilityLabel={accessibilityLabel}
            testID={options.tabBarButtonTestID}
            color={color}
            icon={icon}
            reduceMotionRef={reduceMotionRef}
            onPress={onPress}
            onLongPress={onLongPress}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.bg2,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    position: 'relative',
  },
  pill: {
    position: 'absolute',
    top: 7,
    left: 0,
    width: PILL_WIDTH,
    height: PILL_HEIGHT,
    borderRadius: PILL_RADIUS,
    backgroundColor: PILL_BG,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 7,
    paddingBottom: 8,
    paddingHorizontal: 2,
  },
  iconSlot: {
    height: PILL_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: bodyFont.medium,
    fontSize: TAB_LABEL_SIZE,
    letterSpacing: 0,
    lineHeight: TAB_LABEL_SIZE + 3,
    includeFontPadding: false,
    marginTop: 3,
    textAlign: 'center',
  },
});
