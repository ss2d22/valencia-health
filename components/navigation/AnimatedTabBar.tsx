import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  useColorScheme,
  ScrollView,
} from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { TabBarIcon, TAB_ICONS } from './TabBarIcon';

const ACTIVE_COLOR_LIGHT = '#16a34a';
const ACTIVE_COLOR_DARK = '#d6fe51';
const INACTIVE_LIGHT = '#6b7280';
const INACTIVE_DARK = 'rgba(255,255,255,0.5)';
const MIN_TAB_WIDTH = 68;
const HORIZONTAL_PADDING = 16;

export function AnimatedTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const scrollRef = useRef<ScrollView>(null);

  const visibleRoutes = state.routes.filter((route) => {
    const { options } = descriptors[route.key];
    return (options as any).href !== null;
  });

  const activeVisibleIndex = visibleRoutes.findIndex(
    (route) => route.key === state.routes[state.index].key
  );

  useEffect(() => {
    const offset = activeVisibleIndex * MIN_TAB_WIDTH;
    scrollRef.current?.scrollTo({
      x: Math.max(0, offset - 60),
      animated: true,
    });
  }, [activeVisibleIndex]);

  const androidBgColor = isDark ? '#000000' : '#F5F7F4';
  const borderColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';

  return (
    <View style={[
      styles.container,
      { paddingBottom: insets.bottom },
      Platform.OS === 'android' && { backgroundColor: androidBgColor, borderTopColor: borderColor }
    ]}>
      {Platform.OS === 'ios' && (
        <BlurView
          intensity={80}
          tint={isDark ? 'dark' : 'systemUltraThinMaterial'}
          style={StyleSheet.absoluteFillObject}
        />
      )}

      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        style={styles.scrollView}
      >
        {visibleRoutes.map((route, index) => {
          const { options } = descriptors[route.key];
          const label = options.title || route.name;
          const isFocused = activeVisibleIndex === index;
          const iconConfig = TAB_ICONS[route.name];

          const onPress = () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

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
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            navigation.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <TabItem
              key={route.key}
              label={label}
              iconConfig={iconConfig}
              isFocused={isFocused}
              onPress={onPress}
              onLongPress={onLongPress}
              isDark={isDark}
            />
          );
        })}
      </ScrollView>
    </View>
  );
}

interface TabItemProps {
  label: string;
  iconConfig: { filled: string; outline: string } | undefined;
  isFocused: boolean;
  onPress: () => void;
  onLongPress: () => void;
  isDark: boolean;
}

function TabItem({
  label,
  iconConfig,
  isFocused,
  onPress,
  onLongPress,
  isDark,
}: TabItemProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.92, { damping: 15, stiffness: 400 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 400 });
  };

  const color = isFocused
    ? (isDark ? ACTIVE_COLOR_DARK : ACTIVE_COLOR_LIGHT)
    : (isDark ? INACTIVE_DARK : INACTIVE_LIGHT);

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={isFocused ? { selected: true } : {}}
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={styles.tabItem}
      activeOpacity={1}
    >
      <Animated.View style={[styles.tabItemContent, animatedStyle]}>
        {iconConfig && (
          <TabBarIcon
            name={iconConfig.filled as any}
            nameOutline={iconConfig.outline as any}
            focused={isFocused}
            color={color}
            size={24}
          />
        )}
        <Text
          style={[styles.label, { color, fontWeight: isFocused ? '700' : '500' }]}
          numberOfLines={1}
        >
          {label}
        </Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Platform.OS === 'ios' ? 'transparent' : '#F5F7F4',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(0,0,0,0.08)',
    overflow: 'hidden',
  },
  scrollView: {
    flexGrow: 0,
  },
  scrollContent: {
    flexDirection: 'row',
    paddingHorizontal: HORIZONTAL_PADDING,
  },
  tabItem: {
    minWidth: MIN_TAB_WIDTH,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabItemContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 10,
    maxWidth: 52,
    textAlign: 'center',
    marginTop: 4,
  },
});
