import { useEffect } from 'react';
import { Redirect } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { View } from 'react-native';

export default function Index() {
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hideAsync();
    }
  }, [isLoading]);

  if (isLoading) {
    return <View style={{ flex: 1 }} />;
  }

  if (user) {
    return <Redirect href="/(tabs)/today" />;
  } else {
    return <Redirect href="/(auth)/login" />;
  }
}
