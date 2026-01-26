import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  interpolate,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface CardProps {
  children: React.ReactNode;
  onPress?: () => void;
  variant?: 'elevated' | 'plain' | 'inset' | 'grouped';
  className?: string;
  noPadding?: boolean;
}

export function Card({
  children,
  onPress,
  variant = 'elevated',
  className = '',
  noPadding = false,
}: CardProps) {
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => {
    const scale = interpolate(pressed.value, [0, 1], [1, 0.98]);
    const shadowOpacity = interpolate(pressed.value, [0, 1], [0.06, 0.02]);
    const shadowRadius = interpolate(pressed.value, [0, 1], [6, 2]);

    return {
      transform: [{ scale }],
      shadowOpacity,
      shadowRadius,
    };
  });

  const handlePressIn = () => {
    if (onPress) {
      pressed.value = withSpring(1, { damping: 20, stiffness: 400 });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const handlePressOut = () => {
    if (onPress) {
      pressed.value = withSpring(0, { damping: 20, stiffness: 400 });
    }
  };

  const variantClasses = {
    elevated: 'bg-white dark:bg-[#1C1C1E]',
    plain: 'bg-transparent',
    inset: 'bg-surface dark:bg-[#2C2C2E]',
    grouped: 'bg-white dark:bg-[#1C1C1E]',
  };

  const paddingClass = noPadding ? '' : 'p-4';
  const Component = onPress ? AnimatedPressable : View;

  return (
    <Component
      className={`rounded-xl ${paddingClass} ${variantClasses[variant]} ${className}`}
      style={[
        variant === 'elevated' && styles.elevatedShadow,
        onPress ? animatedStyle : undefined,
      ]}
      onPress={onPress}
      onPressIn={onPress ? handlePressIn : undefined}
      onPressOut={onPress ? handlePressOut : undefined}
    >
      {children}
    </Component>
  );
}

const styles = StyleSheet.create({
  elevatedShadow: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
  },
});
