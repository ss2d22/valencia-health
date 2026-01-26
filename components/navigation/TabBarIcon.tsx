import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  withSpring,
  useDerivedValue,
} from 'react-native-reanimated';

type IoniconsName = keyof typeof Ionicons.glyphMap;

interface TabBarIconProps {
  name: IoniconsName;
  nameOutline: IoniconsName;
  focused: boolean;
  color: string;
  size?: number;
}

export function TabBarIcon({
  name,
  nameOutline,
  focused,
  color,
  size = 24,
}: TabBarIconProps) {
  const progress = useDerivedValue(() => {
    return withSpring(focused ? 1 : 0, {
      damping: 15,
      stiffness: 300,
    });
  }, [focused]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [
        {
          scale: withSpring(focused ? 1 : 0.95, {
            damping: 15,
            stiffness: 300,
          }),
        },
      ],
      opacity: withSpring(focused ? 1 : 0.6, {
        damping: 20,
        stiffness: 300,
      }),
    };
  }, [focused]);

  return (
    <Animated.View style={animatedStyle}>
      <Ionicons
        name={focused ? name : nameOutline}
        size={size}
        color={color}
      />
    </Animated.View>
  );
}

export const TAB_ICONS: Record<string, { filled: IoniconsName; outline: IoniconsName }> = {
  today: { filled: 'today', outline: 'today-outline' },
  coach: { filled: 'sparkles', outline: 'sparkles-outline' },
  pairing: { filled: 'flash', outline: 'flash-outline' },
  compare: { filled: 'stats-chart', outline: 'stats-chart-outline' },
  tickets: { filled: 'ticket', outline: 'ticket-outline' },
  history: { filled: 'calendar', outline: 'calendar-outline' },
  settings: { filled: 'settings', outline: 'settings-outline' },
};
