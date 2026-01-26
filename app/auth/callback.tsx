import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { Button } from '@/components/ui/Button';

export default function AuthCallbackScreen() {
  const router = useRouter();
  const { session, isLoading: authLoading } = useAuth();
  const { theme } = useTheme();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Verifying your account...');

  useEffect(() => {
    const checkSession = async () => {
      await new Promise((resolve) => setTimeout(resolve, 1500));

      if (session) {
        setStatus('success');
        setMessage('Account verified successfully!');
        setTimeout(() => {
          router.replace('/(tabs)/today');
        }, 1500);
      } else if (!authLoading) {
        setStatus('error');
        setMessage('Verification failed. The link may have expired.');
      }
    };

    checkSession();
  }, [session, authLoading, router]);

  const handleRetry = () => {
    router.replace('/(auth)/login');
  };

  return (
    <SafeAreaView className="flex-1 bg-background dark:bg-slate-900">
      <View className="flex-1 items-center justify-center px-6">
        <View
          className="w-24 h-24 rounded-full mb-6 items-center justify-center"
          style={{ backgroundColor: theme.colors.primary + '20' }}
        >
          {status === 'loading' && (
            <ActivityIndicator size="large" color={theme.colors.primary} />
          )}
          {status === 'success' && <Text className="text-5xl">✓</Text>}
          {status === 'error' && <Text className="text-5xl">✗</Text>}
        </View>

        <Text className="text-2xl font-bold text-text dark:text-white mb-4 text-center">
          {status === 'loading' && 'Verifying...'}
          {status === 'success' && 'Success!'}
          {status === 'error' && 'Verification Failed'}
        </Text>

        <Text className="text-base text-textSecondary dark:text-slate-400 text-center mb-8">
          {message}
        </Text>

        {status === 'error' && (
          <Button
            title="Back to Login"
            onPress={handleRetry}
            variant="filled"
            size="lg"
          />
        )}
      </View>
    </SafeAreaView>
  );
}
