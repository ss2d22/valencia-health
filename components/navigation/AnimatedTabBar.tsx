import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Dimensions,
  useColorScheme,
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

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const ACTIVE_COLOR = '#007AFF';
const INACTIVE_COLOR = '#8E8E93';

export function AnimatedTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const visibleRoutes = state.routes.filter((route) => {
    const { options } = descriptors[route.key];
    return (options as any).href !== null;
  });

  const TAB_WIDTH = SCREEN_WIDTH / visibleRoutes.length;

  const activeVisibleIndex = visibleRoutes.findIndex(
    (route) => route.key === state.routes[state.index].key
  );

  const androidBgColor = isDark ? '#1C1C1E' : '#F2F2F7';
  const borderColor = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)';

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

      <View style={styles.tabsContainer}>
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
              width={TAB_WIDTH}
            />
          );
        })}
      </View>
    </View>
  );
}

interface TabItemProps {
  label: string;
  iconConfig: { filled: string; outline: string } | undefined;
  isFocused: boolean;
  onPress: () => void;
  onLongPress: () => void;
  width: number;
}

function TabItem({
  label,
  iconConfig,
  isFocused,
  onPress,
  onLongPress,
  width,
}: TabItemProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: scale.value }],
    };
  });

  const handlePressIn = () => {
    scale.value = withSpring(0.9, { damping: 15, stiffness: 400 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 400 });
  };

  const color = isFocused ? ACTIVE_COLOR : INACTIVE_COLOR;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={isFocused ? { selected: true } : {}}
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[styles.tabItem, { width }]}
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
          style={[
            styles.label,
            { color, fontWeight: isFocused ? '600' : '500' },
          ]}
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
    backgroundColor: Platform.OS === 'ios' ? 'transparent' : '#F2F2F7',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(0,0,0,0.08)',
    overflow: 'hidden',
  },
  tabsContainer: {
    flexDirection: 'row',
    height: 50,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabItemContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 6,
  },
  label: {
    fontSize: 10,
    marginTop: 2,
  },
});
