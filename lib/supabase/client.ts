import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_KEY || '';

if (!supabaseUrl || !supabaseKey) {
  console.warn('Supabase credentials not found. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_KEY');
}

export const getAuthRedirectUrl = () => {
  return Linking.createURL('auth/callback');
};

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export async function handleAuthDeepLink(url: string): Promise<boolean> {
  try {
    if (url.includes('access_token') || url.includes('error')) {
      const hashIndex = url.indexOf('#');
      if (hashIndex === -1) return false;

      const hashParams = new URLSearchParams(url.substring(hashIndex + 1));
      const accessToken = hashParams.get('access_token');
      const refreshToken = hashParams.get('refresh_token');
      const error = hashParams.get('error');
      const errorDescription = hashParams.get('error_description');

      if (error) {
        console.error('[handleAuthDeepLink] Auth error:', error, errorDescription);
        return false;
      }

      if (accessToken && refreshToken) {
        const { error: sessionError } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });

        if (sessionError) {
          console.error('[handleAuthDeepLink] Session error:', sessionError);
          return false;
        }

        console.log('[handleAuthDeepLink] Session set successfully');
        return true;
      }
    }

    return false;
  } catch (error) {
    console.error('[handleAuthDeepLink] Error processing deep link:', error);
    return false;
  }
}
