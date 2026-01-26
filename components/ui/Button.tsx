import React from 'react';
import { Pressable, Text, ActivityIndicator, StyleSheet } from 'react-native';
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
    scale.value = withSpring(0.97, { damping: 15, stiffness: 300 });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 300 });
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
    filled: 'bg-primary',
    gray: 'bg-surface dark:bg-[#2C2C2E]',
    tinted: 'bg-primary/10 dark:bg-primary/20',
    plain: 'bg-transparent',
  };

  const textColorClasses = {
    filled: 'text-white',
    gray: 'text-primary',
    tinted: 'text-primary',
    plain: 'text-primary',
  };

  return (
    <AnimatedPressable
      className={`
        flex-row items-center justify-center rounded-ios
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
        <ActivityIndicator color={variant === 'filled' ? '#FFFFFF' : '#007AFF'} />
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
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
});
