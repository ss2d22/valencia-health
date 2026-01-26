import React, { useState } from 'react';
import { View, Text, KeyboardAvoidingView, Platform, ScrollView, Alert, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, router } from 'expo-router';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/lib/supabase/AuthProvider';

export default function LoginScreen() {
  const { signIn } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  const validateForm = (): boolean => {
    const newErrors: { email?: string; password?: string } = {};

    if (!email) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = 'Invalid email format';
    }

    if (!password) {
      newErrors.password = 'Password is required';
    } else if (password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleLogin = async () => {
    if (!validateForm()) {
      return;
    }

    setIsLoading(true);
    setErrors({});

    try {
      await signIn(email.trim().toLowerCase(), password);
      router.replace('/(tabs)/today');
    } catch (error) {
      console.error('[LoginScreen] Login error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Login failed';

      if (errorMessage.includes('Invalid login credentials')) {
        Alert.alert('Login Failed', 'Invalid email or password. Please try again.');
      } else if (errorMessage.includes('Email not confirmed')) {
        Alert.alert('Email Not Confirmed', 'Please check your email and confirm your account.');
      } else {
        Alert.alert('Login Failed', errorMessage);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F2F2F7] dark:bg-black" edges={['top']}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="flex-1 px-6 py-8 justify-center">
            <Animated.View
              entering={FadeInUp.delay(100).duration(600).springify()}
              className="items-center mb-8"
            >
              <View className="w-20 h-20 rounded-full mb-4 items-center justify-center bg-primary">
                <Ionicons name="heart" size={40} color="white" />
              </View>
              <Text className="text-[28px] font-bold text-black dark:text-white mb-2">
                Welcome Back
              </Text>
              <Text className="text-[15px] text-[#8E8E93] text-center">
                Sign in to continue your health journey
              </Text>
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(200).duration(600).springify()}>
              <Card>
                <View className="gap-4">
                  <Input
                    label="Email"
                    value={email}
                    onChangeText={(text) => {
                      setEmail(text);
                      if (errors.email) {
                        setErrors({ ...errors, email: undefined });
                      }
                    }}
                    placeholder="you@example.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    error={errors.email}
                    editable={!isLoading}
                  />

                  <Input
                    label="Password"
                    value={password}
                    onChangeText={(text) => {
                      setPassword(text);
                      if (errors.password) {
                        setErrors({ ...errors, password: undefined });
                      }
                    }}
                    placeholder="Enter your password"
                    secureTextEntry
                    autoComplete="password"
                    error={errors.password}
                    editable={!isLoading}
                  />

                  <Button
                    title="Sign In"
                    onPress={handleLogin}
                    loading={isLoading}
                    variant="filled"
                    size="lg"
                    fullWidth
                  />

                  <Link href="/(auth)/reset-password" asChild>
                    <TouchableOpacity>
                      <Text className="text-[15px] text-primary text-center">
                        Forgot your password?
                      </Text>
                    </TouchableOpacity>
                  </Link>
                </View>
              </Card>
            </Animated.View>

            <Animated.View
              entering={FadeIn.delay(400).duration(600)}
              className="flex-row items-center justify-center mt-6"
            >
              <Text className="text-[15px] text-[#8E8E93]">
                Don't have an account?{' '}
              </Text>
              <Link href="/(auth)/register" asChild>
                <TouchableOpacity>
                  <Text className="text-[15px] text-primary font-semibold">
                    Sign Up
                  </Text>
                </TouchableOpacity>
              </Link>
            </Animated.View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
