import React, { useState } from 'react';
import { View, Text, KeyboardAvoidingView, Platform, ScrollView, Alert, TouchableOpacity, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, router } from 'expo-router';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/lib/supabase/AuthProvider';

export default function ResetPasswordScreen() {
  const { resetPassword } = useAuth();
  const colorScheme = useColorScheme();
  const accentColor = colorScheme === 'dark' ? '#d6fe51' : '#16a34a';

  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [emailSent, setEmailSent] = useState(false);

  const validateEmail = (): boolean => {
    if (!email) {
      setError('Email is required');
      return false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Invalid email format');
      return false;
    }

    setError(undefined);
    return true;
  };

  const handleResetPassword = async () => {
    if (!validateEmail()) {
      return;
    }

    setIsLoading(true);
    setError(undefined);

    try {
      await resetPassword(email.trim().toLowerCase());

      setEmailSent(true);

      Alert.alert(
        'Check Your Email',
        'We sent you a password reset link. Please check your email.',
        [
          {
            text: 'OK',
            onPress: () => router.back(),
          },
        ]
      );
    } catch (err) {
      console.error('[ResetPasswordScreen] Error:', err);

      const errorMessage = err instanceof Error ? err.message : 'Failed to send reset email';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-black" edges={['top']}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="flex-1 px-5 py-6">
            <Animated.View entering={FadeIn.delay(50).duration(400)}>
              <Link href="/(auth)/login" asChild>
                <TouchableOpacity className="flex-row items-center mb-6">
                  <Ionicons name="chevron-back" size={22} color={accentColor} />
                  <Text style={{ fontSize: 15, fontWeight: '600', color: accentColor, marginLeft: 4 }}>
                    Back to Login
                  </Text>
                </TouchableOpacity>
              </Link>
            </Animated.View>

            <Animated.View
              entering={FadeInUp.delay(100).duration(600).springify()}
              className="items-center mb-6"
            >
              <View
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: 20,
                  backgroundColor: accentColor,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 16,
                }}
              >
                <Ionicons name="key" size={36} color="#000" />
              </View>
              <Text className="text-[28px] font-extrabold text-white mb-2">
                Reset Password
              </Text>
              <Text className="text-[15px] text-white/60 text-center">
                Enter your email and we'll send you a link
              </Text>
            </Animated.View>

            {!emailSent ? (
              <Animated.View entering={FadeInDown.delay(200).duration(600).springify()}>
                <Card>
                  <View className="gap-4">
                    <Input
                      label="Email"
                      value={email}
                      onChangeText={(text) => {
                        setEmail(text);
                        if (error) {
                          setError(undefined);
                        }
                      }}
                      placeholder="you@example.com"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoComplete="email"
                      error={error}
                      editable={!isLoading}
                    />

                    <Button
                      title="Send Reset Link"
                      onPress={handleResetPassword}
                      loading={isLoading}
                      variant="filled"
                      size="lg"
                      fullWidth
                    />
                  </View>
                </Card>
              </Animated.View>
            ) : (
              <Animated.View entering={FadeInDown.delay(200).duration(600).springify()}>
                <Card>
                  <View className="items-center py-4">
                    <View className="w-12 h-12 rounded-full bg-success/15 items-center justify-center mb-3">
                      <Ionicons name="checkmark-circle" size={28} color="#16a34a" />
                    </View>
                    <Text className="text-[17px] font-bold text-black dark:text-white mb-2">
                      Email Sent!
                    </Text>
                    <Text className="text-[15px] text-white/60 text-center mb-4">
                      Check your email for the password reset link.
                    </Text>
                    <Button
                      title="Back to Login"
                      onPress={() => router.push('/(auth)/login')}
                      variant="gray"
                    />
                  </View>
                </Card>
              </Animated.View>
            )}

            <Animated.View
              entering={FadeIn.delay(400).duration(600)}
              className="flex-row items-center justify-center mt-6"
            >
              <Text className="text-[15px] text-white/60">
                Remember your password?{' '}
              </Text>
              <Link href="/(auth)/login" asChild>
                <TouchableOpacity>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: accentColor }}>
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
