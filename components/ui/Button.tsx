import React from 'react';
import { Pressable, Text, ActivityIndicator, StyleSheet, useColorScheme } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'filled' | 'gray' | 'tinted' | 'plain';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  className?: string;
  fullWidth?: boolean;
}

export function Button({
  title,
  onPress,
  variant = 'filled',
  size = 'md',
  disabled = false,
  loading = false,
  leftIcon,
  rightIcon,
  className = '',
  fullWidth = false,
}: ButtonProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.96, { damping: 12, stiffness: 350 });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 12, stiffness: 350 });
  };

  const sizeClasses = {
    sm: 'px-4 py-2 min-h-[36px]',
    md: 'px-5 py-3 min-h-[44px]',
    lg: 'px-6 py-4 min-h-[50px]',
  };

  const textSizeClasses = {
    sm: 'text-[15px]',
    md: 'text-[17px]',
    lg: 'text-[17px]',
  };

  const variantClasses = {
    filled: 'bg-primary dark:bg-primary-dark',
    gray: 'bg-surface dark:bg-[#2C2C2E]',
    tinted: 'bg-primary/10 dark:bg-primary/20',
    plain: 'bg-transparent',
  };

  const textColorClasses = {
    filled: 'text-white',
    gray: 'text-primary dark:text-primary-dark',
    tinted: 'text-primary dark:text-primary-dark',
    plain: 'text-primary dark:text-primary-dark',
  };

  return (
    <AnimatedPressable
      className={`
        flex-row items-center justify-center rounded-2xl
        ${variantClasses[variant]}
        ${sizeClasses[size]}
        ${disabled || loading ? 'opacity-40' : ''}
        ${fullWidth ? 'w-full' : ''}
        ${className}
      `}
      style={[animatedStyle, variant === 'filled' && styles.filledShadow]}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled || loading}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'filled' ? '#FFFFFF' : '#d6fe51'} />
      ) : (
        <>
          {leftIcon && <>{leftIcon}</>}
          <Text
            className={`
              font-semibold
              ${textSizeClasses[size]}
              ${textColorClasses[variant]}
              ${leftIcon ? 'ml-2' : ''}
              ${rightIcon ? 'mr-2' : ''}
            `}
          >
            {title}
          </Text>
          {rightIcon && <>{rightIcon}</>}
        </>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  filledShadow: {
    shadowColor: '#d6fe51',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
});
