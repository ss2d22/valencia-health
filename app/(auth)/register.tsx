import React, { useState } from 'react';
import {
  View,
  Text,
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
import { Link } from 'expo-router';
import Animated, {
  FadeIn,
  FadeInDown,
  SlideInRight,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/lib/supabase/AuthProvider';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const accentColor = isDark ? '#d6fe51' : '#16a34a';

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
    const newErrors: Record<string, string> = {};

    if (!name) newErrors.name = 'Name is required';
    else if (name.length < 2) newErrors.name = 'Name must be at least 2 characters';

    if (!email) newErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) newErrors.email = 'Invalid email format';

    if (!password) newErrors.password = 'Password is required';
    else if (password.length < 8) newErrors.password = 'Password must be at least 8 characters';
    else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
      newErrors.password = 'Password must contain uppercase, lowercase, and number';
    }

    if (!confirmPassword) newErrors.confirmPassword = 'Please confirm your password';
    else if (password !== confirmPassword) newErrors.confirmPassword = 'Passwords do not match';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleRegister = async () => {
    if (!validateForm()) return;

    setIsLoading(true);
    setErrors({});

    try {
      await signUp(email.trim().toLowerCase(), password, name.trim());
      Alert.alert('Registration Successful', 'Please check your email to verify your account.', [{ text: 'OK' }]);
    } catch (error) {
      console.error('[RegisterScreen] Registration error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Registration failed';

      if (errorMessage.includes('already registered')) {
        Alert.alert('Registration Failed', 'This email is already registered. Please sign in.');
      } else if (errorMessage.includes('Invalid email')) {
        setErrors({ ...errors, email: 'Invalid email address' });
      } else {
        Alert.alert('Registration Failed', errorMessage);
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
          <View style={[styles.logoBadge, { backgroundColor: accentColor }]}>
            <Ionicons name="trophy" size={42} color="#000" />
          </View>
          <View style={styles.brandRow}>
            <Text style={styles.brandGet}>GET</Text>
            <Text style={styles.brandFit}>FIT</Text>
          </View>
          <Text style={[styles.tagline, styles.taglineDark]}>
            Join the game. Start winning.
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
              <Text style={[styles.formTitle, styles.textLight]}>Create account</Text>
              <Text style={[styles.formSubtitle, styles.subtitleDark]}>
                Start your fitness journey today
              </Text>

              <View style={styles.form}>
                <Input
                  label="Full Name"
                  value={name}
                  onChangeText={(text) => {
                    setName(text);
                    if (errors.name) setErrors({ ...errors, name: undefined });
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
                    if (errors.confirmPassword) setErrors({ ...errors, confirmPassword: undefined });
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

                <Text style={[styles.termsText, styles.subtitleDark]}>
                  By creating an account, you agree to our{'\n'}
                  Terms of Service and Privacy Policy
                </Text>
              </View>
            </View>
          </Animated.View>

          <Animated.View
            entering={FadeIn.delay(500).duration(400)}
            style={styles.footer}
          >
            <Text style={[styles.footerText, styles.subtitleDark]}>
              Already have an account?{' '}
            </Text>
            <Link href="/(auth)/login" asChild>
              <TouchableOpacity>
                <Text style={[styles.signUpLink, { color: accentColor }]}>Sign In</Text>
              </TouchableOpacity>
            </Link>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  containerDark: { backgroundColor: '#000000' },
  containerLight: { backgroundColor: '#000000' },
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
  heroContent: { alignItems: 'center' },
  logoBadge: {
    width: 80,
    height: 80,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 2,
  },
  brandGet: {
    fontSize: 52,
    fontWeight: '900',
    letterSpacing: 6,
    color: '#ffffff',
  },
  brandFit: {
    fontSize: 52,
    fontWeight: '900',
    letterSpacing: 6,
    color: '#d6fe51',
  },
  textLight: { color: '#ffffff' },
  tagline: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 3,
    marginTop: 12,
  },
  taglineDark: { color: '#d6fe51' },
  taglineLight: { color: '#d6fe51' },
  keyboardView: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  formWrapper: { marginTop: -36 },
  formCard: {
    backgroundColor: '#0a0a0a',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    padding: 24,
    overflow: 'hidden',
    shadowColor: '#d6fe51',
    shadowOffset: { width: -2, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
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
  subtitleDark: { color: 'rgba(255, 255, 255, 0.6)' },
  form: { gap: 0 },
  termsText: {
    fontSize: 13,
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
  footerText: { fontSize: 15 },
  signUpLink: { fontSize: 15, fontWeight: '800' },
});
