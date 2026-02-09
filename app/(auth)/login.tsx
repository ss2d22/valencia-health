import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  TouchableOpacity,
  useColorScheme,
  StyleSheet,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, router } from 'expo-router';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  SlideInRight,
  SlideInLeft,
} from 'react-native-reanimated';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/lib/supabase/AuthProvider';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function LoginScreen() {
  const { signIn } = useAuth();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const accentColor = isDark ? '#d6fe51' : '#16a34a';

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
    if (!validateForm()) return;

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
    <SafeAreaView
      edges={['top']}
      style={[
        styles.container,
        isDark ? styles.containerDark : styles.containerLight,
      ]}
    >
      {/* Hero - bold sporty branding */}
      <View style={styles.hero}>
        <View style={[styles.accentBar, { backgroundColor: accentColor }]} />
        <View style={[styles.accentBarSmall, { backgroundColor: accentColor }]} />
        <View style={[styles.accentBarBottom, { backgroundColor: accentColor }]} />
        <Animated.View
          entering={FadeInDown.duration(500).springify()}
          style={styles.heroContent}
        >
          <Image
            source={require('@/assets/icon.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
          <Text style={[styles.tagline, { color: '#ffffff' }]}>
            Sign in to <Text style={[styles.tagline, styles.taglineDark]}>CRUSH</Text> your goals
          </Text>
        </Animated.View>
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View
            entering={SlideInRight.delay(200).duration(500).springify()}
            style={styles.formWrapper}
          >
            <View style={styles.formCard}>
              <Text style={[styles.formTitle, styles.textLight]}>
                Welcome back
              </Text>

              <View style={styles.form}>
                <Input
                  label="Email"
                  value={email}
                  onChangeText={(text) => {
                    setEmail(text);
                    if (errors.email) setErrors({ ...errors, email: undefined });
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
                    if (errors.password) setErrors({ ...errors, password: undefined });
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
                    <Text style={[styles.forgotLink, { color: accentColor }]}>
                      Forgot your password?
                    </Text>
                  </TouchableOpacity>
                </Link>
              </View>
            </View>
          </Animated.View>

          <Animated.View
            entering={FadeIn.delay(500).duration(400)}
            style={styles.footer}
          >
            <Text style={[styles.footerText, styles.subtitleDark]}>
              Don't have an account?{' '}
            </Text>
            <Link href="/(auth)/register" asChild>
              <TouchableOpacity>
                <Text style={[styles.signUpLink, { color: accentColor }]}>
                  Sign Up
                </Text>
              </TouchableOpacity>
            </Link>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  containerDark: {
    backgroundColor: '#000000',
  },
  containerLight: {
    backgroundColor: '#000000',
  },
  hero: {
    paddingTop: 48,
    paddingHorizontal: 24,
    paddingBottom: 48,
    minHeight: 280,
  },
  accentBar: {
    position: 'absolute',
    top: 0,
    left: -SCREEN_WIDTH * 0.4,
    width: SCREEN_WIDTH * 1.2,
    height: 8,
    transform: [{ rotate: '-18deg' }],
    opacity: 1,
  },
  accentBarSmall: {
    position: 'absolute',
    top: 32,
    right: -20,
    width: 100,
    height: 5,
    transform: [{ rotate: '15deg' }],
    opacity: 0.8,
  },
  accentBarBottom: {
    position: 'absolute',
    bottom: 60,
    left: -SCREEN_WIDTH * 0.2,
    width: SCREEN_WIDTH * 0.6,
    height: 4,
    transform: [{ rotate: '-8deg' }],
    opacity: 0.5,
  },
  heroContent: {
    alignItems: 'center',
  },
  logoImage: {
    width: 140,
    height: 140,
    marginBottom: 15,
  },
  textLight: {
    color: '#ffffff',
  },
  textDark: {
    color: '#ffffff',
  },
  tagline: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 3,
    marginTop: 15,
  },
  taglineDark: {
    color: '#d6fe51',
  },
  taglineLight: {
    color: '#d6fe51',
  },
  keyboardView: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  formWrapper: {
    marginTop: 15,
  },
  formCard: {
    backgroundColor: '#0a0a0a',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    padding: 24,
    overflow: 'hidden',
    shadowColor: '#d6fe51',
    shadowOpacity: 0.2,
    shadowRadius: 15,
    elevation: 8,
  },
  formTitle: {
    fontSize: 26,
    fontWeight: '900',
    marginBottom: 4,
  },
  formSubtitle: {
    fontSize: 15,
    marginBottom: 24,
  },
  subtitleDark: {
    color: 'rgba(255, 255, 255, 0.6)',
  },
  subtitleLight: {
    color: 'rgba(255, 255, 255, 0.6)',
  },
  form: {
    gap: 0,
  },
  forgotLink: {
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 12,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 28,
    flexWrap: 'wrap',
  },
  footerText: {
    fontSize: 15,
  },
  signUpLink: {
    fontSize: 15,
    fontWeight: '800',
  },
});
