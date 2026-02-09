import React, { useState } from 'react';
import { View, TextInput, Text, TextInputProps } from 'react-native';
import { useTheme } from '@/lib/theme/ThemeProvider';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  containerClassName?: string;
}

export function Input({
  label,
  error,
  helperText,
  leftIcon,
  rightIcon,
  containerClassName = '',
  className = '',
  ...props
}: InputProps) {
  const { theme } = useTheme();
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View className={`mb-4 ${containerClassName}`}>
      {label && (
        <Text className="text-sm font-medium text-text mb-2 dark:text-white">
          {label}
        </Text>
      )}

      <View
        className={`
          flex-row items-center
          bg-surface dark:bg-white/5
          border-2 rounded-2xl px-4
          ${error ? 'border-danger' : isFocused ? 'border-primary dark:border-primary-dark' : 'border-border dark:border-white/20'}
          ${className}
        `}
      >
        {leftIcon && <View className="mr-2">{leftIcon}</View>}

        <TextInput
          className="flex-1 py-3 text-base text-text dark:text-white"
          placeholderTextColor={theme.colors.textMuted}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          {...props}
        />

        {rightIcon && <View className="ml-2">{rightIcon}</View>}
      </View>

      {error && (
        <Text className="text-sm text-danger mt-1">
          {error}
        </Text>
      )}

      {helperText && !error && (
        <Text className="text-sm text-textMuted dark:text-slate-400 mt-1">
          {helperText}
        </Text>
      )}
    </View>
  );
}
