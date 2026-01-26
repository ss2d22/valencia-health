import React, { useState } from 'react';
import { View, Text, KeyboardAvoidingView, Platform, ScrollView, Alert, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link } from 'expo-router';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/lib/supabase/AuthProvider';

export default function RegisterScreen() {
  const { signUp } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});

  const validateForm = (): boolean => {
    const newErrors: {
      name?: string;
      email?: string;
      password?: string;
      confirmPassword?: string;
    } = {};

    if (!name) {
      newErrors.name = 'Name is required';
    } else if (name.length < 2) {
      newErrors.name = 'Name must be at least 2 characters';
    }

    if (!email) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = 'Invalid email format';
    }

    if (!password) {
      newErrors.password = 'Password is required';
    } else if (password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters';
    } else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
      newErrors.password = 'Password must contain uppercase, lowercase, and number';
    }

    if (!confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password';
    } else if (password !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleRegister = async () => {
    if (!validateForm()) {
      return;
    }

    setIsLoading(true);
    setErrors({});

    try {
      await signUp(email.trim().toLowerCase(), password, name.trim());

      Alert.alert(
        'Registration Successful',
        'Please check your email to verify your account.',
        [
          { text: 'OK' },
        ]
      );
    } catch (error) {
      console.error('[RegisterScreen] Registration error:', error);

      const errorMessage = error instanceof Error ? error.message : 'Registration failed';

      if (errorMessage.includes('already registered')) {
        Alert.alert('Registration Failed', 'This email is already registered. Please sign in.');
      } else if (errorMessage.includes('Invalid email')) {
        setErrors({ email: 'Invalid email address' });
      } else {
        Alert.alert('Registration Failed', errorMessage);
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
              className="items-center mb-6"
            >
              <View className="w-20 h-20 rounded-full mb-4 items-center justify-center bg-[#34C759]">
                <Ionicons name="trophy" size={40} color="white" />
              </View>
              <Text className="text-[28px] font-bold text-black dark:text-white mb-2">
                Create Account
              </Text>
              <Text className="text-[15px] text-[#8E8E93] text-center">
                Join Valencia Health and start your journey
              </Text>
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(200).duration(600).springify()}>
              <Card>
                <View className="gap-4">
                  <Input
                    label="Full Name"
                    value={name}
                    onChangeText={(text) => {
                      setName(text);
                      if (errors.name) {
                        setErrors({ ...errors, name: undefined });
                      }
                    }}
                    placeholder="John Doe"
                    autoComplete="name"
                    autoCapitalize="words"
                    error={errors.name}
                    editable={!isLoading}
                  />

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
                    autoComplete="password-new"
                    error={errors.password}
                    helperText="Min 8 chars with uppercase, lowercase, and number"
                    editable={!isLoading}
                  />

                  <Input
                    label="Confirm Password"
                    value={confirmPassword}
                    onChangeText={(text) => {
                      setConfirmPassword(text);
                      if (errors.confirmPassword) {
                        setErrors({ ...errors, confirmPassword: undefined });
                      }
                    }}
                    placeholder="Confirm your password"
                    secureTextEntry
                    autoComplete="password-new"
                    error={errors.confirmPassword}
                    editable={!isLoading}
                  />

                  <Button
                    title="Create Account"
                    onPress={handleRegister}
                    loading={isLoading}
                    variant="filled"
                    size="lg"
                    fullWidth
                  />

                  <Text className="text-[13px] text-[#8E8E93] text-center">
                    By creating an account, you agree to our{'\n'}
                    Terms of Service and Privacy Policy
                  </Text>
                </View>
              </Card>
            </Animated.View>

            <Animated.View
              entering={FadeIn.delay(400).duration(600)}
              className="flex-row items-center justify-center mt-6"
            >
              <Text className="text-[15px] text-[#8E8E93]">
                Already have an account?{' '}
              </Text>
              <Link href="/(auth)/login" asChild>
                <TouchableOpacity>
                  <Text className="text-[15px] text-primary font-semibold">
                    Sign In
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
