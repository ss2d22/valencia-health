import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { useSyncEngine } from '@/lib/health/useSyncEngine';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import {
  requestHealthPermissions,
  getHealthPermissionStatus,
  openHealthSettings,
  isNativeModuleAvailable,
  HealthDataType,
  HealthPermissionStatus,
} from '@/modules/health-bridge/src';

export default function SettingsScreen() {
  const { user, signOut } = useAuth();
  const { performInitialSync, resetAndResync, isSyncing, syncProgress, lastSync } = useSyncEngine();
  const [permissionStatus, setPermissionStatus] = useState<string>('unknown');
  const [isRequestingPermissions, setIsRequestingPermissions] = useState(false);

  useEffect(() => {
    checkPermissionStatus();
  }, []);

  const checkPermissionStatus = async () => {
    if (!isNativeModuleAvailable()) {
      setPermissionStatus('unavailable');
      return;
    }

    try {
      const status = await getHealthPermissionStatus([
        HealthDataType.STEPS,
        HealthDataType.ACTIVE_CALORIES,
        HealthDataType.WORKOUTS,
        HealthDataType.SLEEP,
      ]);
      setPermissionStatus(status);
    } catch (error) {
      console.error('[Settings] Error checking permission status:', error);
      setPermissionStatus('error');
    }
  };

  const handleSignOut = async () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          try {
            await signOut();
            router.replace('/(auth)/login');
          } catch (error) {
            console.error('[Settings] Sign out error:', error);
            Alert.alert('Error', 'Failed to sign out. Please try again.');
          }
        },
      },
    ]);
  };

  const handleRequestHealthPermissions = async () => {
    if (!isNativeModuleAvailable()) {
      Alert.alert(
        'Not Available',
        'Health data access is not available. Please ensure you are running a development build, not Expo Go.'
      );
      return;
    }

    setIsRequestingPermissions(true);

    try {
      const result = await requestHealthPermissions([
        HealthDataType.STEPS,
        HealthDataType.ACTIVE_CALORIES,
        HealthDataType.WORKOUTS,
        HealthDataType.SLEEP,
        HealthDataType.HEART_RATE,
        HealthDataType.HRV,
        HealthDataType.VO2_MAX,
      ]);

      if (result.granted) {
        Alert.alert('Success', 'Health permissions granted! Your data will now sync automatically.');
        setPermissionStatus(HealthPermissionStatus.AUTHORIZED);
      } else {
        Alert.alert(
          'Permissions Required',
          'Health permissions are needed to track your activity. Please enable them in Settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Open Health App',
              onPress: () => openHealthSettings(),
            },
          ]
        );
        await checkPermissionStatus();
      }
    } catch (error) {
      console.error('[Settings] Permission request error:', error);
      Alert.alert('Error', 'Failed to request health permissions. Please try again.');
    } finally {
      setIsRequestingPermissions(false);
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'This will permanently delete your account and all associated data. This action cannot be undone.\n\nAre you absolutely sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Contact Support',
              'To delete your account, please contact support at support@valenciahealth.com',
              [{ text: 'OK' }]
            );
          },
        },
      ]
    );
  };

  const SettingsRow = ({
    label,
    value,
    onPress,
    isDestructive,
    showChevron = true,
    disabled,
  }: {
    label: string;
    value?: string;
    onPress?: () => void;
    isDestructive?: boolean;
    showChevron?: boolean;
    disabled?: boolean;
  }) => (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || !onPress}
      className="flex-row items-center justify-between py-2"
    >
      <Text
        className={`text-[13px] ${
          isDestructive ? 'text-danger' : 'text-black dark:text-white'
        }`}
      >
        {label}
      </Text>
      <View className="flex-row items-center">
        {value && (
          <Text className="text-[13px] text-[#8E8E93] mr-2">{value}</Text>
        )}
        {showChevron && onPress && (
          <Ionicons name="chevron-forward" size={16} color="#C7C7CC" />
        )}
      </View>
    </TouchableOpacity>
  );

  const SectionHeader = ({ title }: { title: string }) => (
    <Text className="text-[11px] font-normal text-[#8E8E93] uppercase tracking-wide px-4 pb-1 pt-4">
      {title}
    </Text>
  );

  return (
    <SafeAreaView className="flex-1 bg-[#F2F2F7] dark:bg-black" edges={['top']}>
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 100 }}>
        {/* Header */}
        <Animated.View
          entering={FadeIn.duration(300)}
          className="px-4 pt-1 pb-1 bg-[#F2F2F7] dark:bg-black"
        >
          <Text className="text-[28px] font-bold text-black dark:text-white">Settings</Text>
        </Animated.View>

        {/* Account Section */}
        <Animated.View entering={FadeInDown.delay(100).springify()}>
          <SectionHeader title="Account" />
        </Animated.View>
        <Animated.View
          entering={FadeInDown.delay(150).springify()}
          className="px-4"
        >
          <Card noPadding>
            <View className="px-3">
              {user && (
                <>
                  <View className="py-2 border-b border-borderLight dark:border-[#38383A]">
                    <Text className="text-[11px] text-[#8E8E93]">Email</Text>
                    <Text className="text-[13px] text-black dark:text-white">{user.email}</Text>
                  </View>
                  <View className="py-2 border-b border-borderLight dark:border-[#38383A]">
                    <Text className="text-[11px] text-[#8E8E93]">User ID</Text>
                    <Text className="text-[11px] text-[#8E8E93] font-mono">{user.id}</Text>
                  </View>
                  <SettingsRow
                    label="Sign Out"
                    onPress={handleSignOut}
                    isDestructive
                    showChevron={false}
                  />
                </>
              )}
            </View>
          </Card>
        </Animated.View>

        {/* Health Data Section */}
        <Animated.View entering={FadeInDown.delay(200).springify()}>
          <SectionHeader title="Health Data" />
        </Animated.View>
        <Animated.View
          entering={FadeInDown.delay(250).springify()}
          className="px-4"
        >
          <Card noPadding>
            <View className="px-3">
              <TouchableOpacity
                onPress={handleRequestHealthPermissions}
                disabled={isRequestingPermissions}
                className="py-2 border-b border-borderLight dark:border-[#38383A]"
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-1">
                    <Text className="text-[13px] text-black dark:text-white">
                      Health Permissions
                    </Text>
                    <View className="flex-row items-center mt-0.5">
                      <View
                        className={`w-1.5 h-1.5 rounded-full mr-1 ${
                          permissionStatus === 'authorized'
                            ? 'bg-success'
                            : permissionStatus === 'unavailable'
                            ? 'bg-warning'
                            : 'bg-danger'
                        }`}
                      />
                      <Text className="text-[11px] text-[#8E8E93]">
                        {permissionStatus === 'authorized'
                          ? 'Granted'
                          : permissionStatus === 'unavailable'
                          ? 'Not available'
                          : permissionStatus === 'unknown'
                          ? 'Tap to grant'
                          : 'Not granted'}
                      </Text>
                    </View>
                  </View>
                  <Text className="text-[13px] text-[#C7C7CC]">
                    {isRequestingPermissions ? '...' : '›'}
                  </Text>
                </View>
              </TouchableOpacity>

              <View className="py-2 border-b border-borderLight dark:border-[#38383A]">
                <Text className="text-[13px] text-black dark:text-white">
                  Last Synced
                </Text>
                <Text className="text-[11px] text-[#8E8E93]">
                  {lastSync
                    ? `${lastSync.toLocaleDateString()} at ${lastSync.toLocaleTimeString()}`
                    : 'Never synced'}
                </Text>
              </View>

              <TouchableOpacity
                onPress={async () => {
                  if (isSyncing) return;
                  Alert.alert(
                    'Sync Historical Data',
                    'This will sync the last 30 days of health data.',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Sync',
                        onPress: async () => {
                          try {
                            await performInitialSync(30);
                            Alert.alert('Success', 'Health data synced successfully!');
                          } catch (error) {
                            Alert.alert(
                              'Sync Failed',
                              error instanceof Error ? error.message : 'Unknown error'
                            );
                          }
                        },
                      },
                    ]
                  );
                }}
                disabled={isSyncing}
                className="py-2 border-b border-borderLight dark:border-[#38383A]"
              >
                <View className="flex-row items-center justify-between">
                  <Text className="text-[13px] text-primary">
                    {isSyncing
                      ? syncProgress
                        ? `Syncing... ${syncProgress.current}/${syncProgress.total}`
                        : 'Syncing...'
                      : 'Sync Last 30 Days'}
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={async () => {
                  if (isSyncing) return;
                  Alert.alert(
                    'Reset & Resync',
                    'This will clear your local health data and re-sync everything from scratch.',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Reset & Resync',
                        style: 'destructive',
                        onPress: async () => {
                          try {
                            await resetAndResync(30);
                            Alert.alert('Success', 'Health data reset and synced successfully!');
                          } catch (error) {
                            Alert.alert(
                              'Reset Failed',
                              error instanceof Error ? error.message : 'Unknown error'
                            );
                          }
                        },
                      },
                    ]
                  );
                }}
                disabled={isSyncing}
                className="py-2"
              >
                <View className="flex-row items-center justify-between">
                  <Text className="text-[13px] text-warning">
                    {isSyncing ? 'Syncing...' : 'Reset & Resync Data'}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </Card>
        </Animated.View>

        {/* Privacy & Security */}
        <Animated.View entering={FadeInDown.delay(300).springify()}>
          <SectionHeader title="Privacy & Security" />
        </Animated.View>
        <Animated.View
          entering={FadeInDown.delay(350).springify()}
          className="px-4"
        >
          <Card noPadding>
            <View className="px-3">
              <SettingsRow
                label="Privacy Policy"
                onPress={() => {
                  Alert.alert(
                    'Privacy Policy',
                    'View our privacy policy at:\nhttps://valenciahealth.com/privacy'
                  );
                }}
              />
              <View className="border-b border-borderLight dark:border-[#38383A]" />
              <SettingsRow
                label="Terms of Service"
                onPress={() => {
                  Alert.alert(
                    'Terms of Service',
                    'View our terms of service at:\nhttps://valenciahealth.com/terms'
                  );
                }}
              />
            </View>
          </Card>
          <Text className="text-[10px] text-[#8E8E93] px-4 pt-1">
            Your health data is encrypted and stored securely.
          </Text>
        </Animated.View>

        {/* About Section */}
        <Animated.View entering={FadeInDown.delay(400).springify()}>
          <SectionHeader title="About" />
        </Animated.View>
        <Animated.View
          entering={FadeInDown.delay(450).springify()}
          className="px-4"
        >
          <Card noPadding>
            <View className="px-3">
              <SettingsRow
                label="Version"
                value={Constants.expoConfig?.version || '1.0.0'}
                showChevron={false}
              />
              <View className="border-b border-borderLight dark:border-[#38383A]" />
              <SettingsRow
                label="Build"
                value={String(Constants.expoConfig?.ios?.buildNumber || Constants.expoConfig?.android?.versionCode || '1')}
                showChevron={false}
              />
              <View className="border-b border-borderLight dark:border-[#38383A]" />
              <SettingsRow
                label="Contact Support"
                onPress={() => {
                  Alert.alert(
                    'Support',
                    'Need help? Contact us at:\nsupport@valenciahealth.com'
                  );
                }}
              />
              <View className="border-b border-borderLight dark:border-[#38383A]" />
              <SettingsRow
                label="Rate the App"
                onPress={() => {
                  Alert.alert(
                    'Rate Us',
                    'Enjoying Valencia Health? Please rate us on the App Store or Google Play!'
                  );
                }}
              />
            </View>
          </Card>
        </Animated.View>

        {/* Danger Zone */}
        <Animated.View entering={FadeInDown.delay(500).springify()}>
          <SectionHeader title="Danger Zone" />
        </Animated.View>
        <Animated.View
          entering={FadeInDown.delay(550).springify()}
          className="px-4"
        >
          <Card noPadding>
            <View className="px-3">
              <TouchableOpacity onPress={handleDeleteAccount} className="py-2">
                <Text className="text-[13px] text-danger">Delete Account</Text>
                <Text className="text-[10px] text-[#8E8E93]">
                  Permanently delete your account and all data
                </Text>
              </TouchableOpacity>
            </View>
          </Card>
        </Animated.View>

        <Animated.View
          entering={FadeInDown.delay(600).springify()}
          className="px-4 pt-4 pb-2 items-center"
        >
          <Text className="text-[11px] text-[#8E8E93] text-center">
            Valencia Health
          </Text>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}
