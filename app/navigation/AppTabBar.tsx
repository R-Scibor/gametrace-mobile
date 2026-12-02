import { useEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import {
  AccessibilityInfo,
  Animated,
  StyleSheet,
  TouchableOpacity,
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

// Tab labels share one row of five slots: cap system font scaling, then shrink to fit.
const TAB_LABEL_FONT_CAP = 1.15;
const ICON_SLOT_HEIGHT = 36;
const ACTIVE_ICON_SCALE = 1.08;
const ACTIVE_ICON_OFFSET_Y = -2;

// Quick ~240ms settling time with subtle spring feel and no toy bounce.
const SPRING_CONFIG = {
  stiffness: 320,
  damping: 28,
  mass: 1,
  useNativeDriver: true,
} as const;

type TabItemProps = {
  isFocused: boolean;
  label: string;
  accessibilityLabel: string;
  testID?: string;
  activeColor: string;
  inactiveColor: string;
  activeIcon: ReactNode;
  inactiveIcon: ReactNode;
  reduceMotionRef: RefObject<boolean>;
  onPress: () => void;
  onLongPress: () => void;
};

function TabItem({
  isFocused,
  label,
  accessibilityLabel,
  testID,
  activeColor,
  inactiveColor,
  activeIcon,
  inactiveIcon,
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
  const activeOpacity = focusAnim;
  const inactiveOpacity = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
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
      <Animated.View style={[styles.iconSlot, { transform: [{ scale }, { translateY }] }]}>
        <Animated.View
          pointerEvents="none"
          style={[styles.iconLayer, { opacity: inactiveOpacity }]}
        >
          {inactiveIcon}
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[styles.iconLayer, { opacity: activeOpacity }]}
        >
          {activeIcon}
        </Animated.View>
      </Animated.View>
      <View style={styles.labelSlot}>
        <Animated.Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          maxFontSizeMultiplier={TAB_LABEL_FONT_CAP}
          style={[styles.label, styles.labelOverlay, { color: inactiveColor, opacity: inactiveOpacity }]}
        >
          {label}
        </Animated.Text>
        <Animated.Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          maxFontSizeMultiplier={TAB_LABEL_FONT_CAP}
          style={[styles.label, { color: activeColor, opacity: activeOpacity }]}
        >
          {label}
        </Animated.Text>
      </View>
    </TouchableOpacity>
  );
}

/**
 * Custom bottom tab bar. Active state is an orange color crossfade plus a
 * short icon scale/lift. Reduced motion snaps both with no animation.
 */
export default function AppTabBar({
  state,
  descriptors,
  navigation,
  insets,
}: BottomTabBarProps) {
  const reduceMotionRef = useRef(false);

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

  return (
    <View
      testID="app-tab-bar"
      accessibilityRole="tablist"
      style={[
        styles.bar,
        {
          height: TAB_BAR_CONTENT_HEIGHT + insets.bottom,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const descriptor = descriptors[route.key];
        const options = descriptor?.options ?? {};
        const isFocused = state.index === index;

        const activeColor = options.tabBarActiveTintColor ?? colors.orange;
        const inactiveColor = options.tabBarInactiveTintColor ?? colors.text2;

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

        const iconArgs = { focused: isFocused, size: TAB_ICON_SIZE };
        const activeIcon = options.tabBarIcon?.({ ...iconArgs, color: activeColor });
        const inactiveIcon = options.tabBarIcon?.({ ...iconArgs, color: inactiveColor });

        return (
          <TabItem
            key={route.key}
            isFocused={isFocused}
            label={label}
            accessibilityLabel={accessibilityLabel}
            testID={options.tabBarButtonTestID}
            activeColor={activeColor}
            inactiveColor={inactiveColor}
            activeIcon={activeIcon}
            inactiveIcon={inactiveIcon}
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
    height: ICON_SLOT_HEIGHT,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconLayer: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelSlot: {
    marginTop: 3,
    width: '100%',
    justifyContent: 'center',
  },
  labelOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  label: {
    fontFamily: bodyFont.medium,
    fontSize: TAB_LABEL_SIZE,
    letterSpacing: 0,
    lineHeight: TAB_LABEL_SIZE + 3,
    includeFontPadding: false,
    textAlign: 'center',
  },
});
