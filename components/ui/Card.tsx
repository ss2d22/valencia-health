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
    const scale = interpolate(pressed.value, [0, 1], [1, 0.97]);
    const shadowOpacity = interpolate(pressed.value, [0, 1], [0.08, 0.03]);
    const shadowRadius = interpolate(pressed.value, [0, 1], [8, 3]);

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

  const   variantClasses = {
    elevated: 'bg-white dark:bg-[#0f0f0f] border border-transparent dark:border-primary-dark/25',
    plain: 'bg-transparent',
    inset: 'bg-surface dark:bg-[#141414]',
    grouped: 'bg-white dark:bg-[#0f0f0f] border border-transparent dark:border-primary-dark/25',
  };

  const paddingClass = noPadding ? '' : 'p-4';
  const Component = onPress ? AnimatedPressable : View;

  return (
    <Component
      className={`rounded-2xl overflow-hidden ${paddingClass} ${variantClasses[variant]} ${className}`}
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
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
});
