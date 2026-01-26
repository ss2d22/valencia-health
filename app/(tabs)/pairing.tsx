import React, { useState } from 'react';
import { View, Text, ScrollView, Alert, Share, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { useDuels } from '@/lib/duels';

export default function PairingScreen() {
  const {
    activeDuel,
    opponent,
    hasActiveDuel,
    hasPendingDuel,
    createNewDuel,
    joinByCode,
    leaveDuel,
    isLoading,
  } = useDuels();

  const [inviteCode, setInviteCode] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);

  const handleCreateDuel = async () => {
    try {
      setIsCreating(true);

      const duel = await createNewDuel();

      Alert.alert(
        'Duel Created!',
        `Your invite code is: ${duel.inviteCode}\n\nShare this code with a friend to start your health duel.`,
        [
          {
            text: 'Share Code',
            onPress: () => handleShareInviteCode(duel.inviteCode),
          },
          {
            text: 'OK',
            style: 'cancel',
          },
        ]
      );
    } catch (error) {
      console.error('[PairingScreen] Create duel error:', error);
      Alert.alert('Error', error instanceof Error ? error.message : 'Failed to create duel');
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoinDuel = async () => {
    if (!inviteCode.trim()) {
      Alert.alert('Error', 'Please enter an invite code');
      return;
    }

    try {
      setIsJoining(true);

      await joinByCode(inviteCode.trim());

      setInviteCode('');

      Alert.alert('Success', 'You have joined the duel! Start tracking your health to compete.');
    } catch (error) {
      console.error('[PairingScreen] Join duel error:', error);
      Alert.alert('Error', error instanceof Error ? error.message : 'Failed to join duel');
    } finally {
      setIsJoining(false);
    }
  };

  const handleShareInviteCode = async (code: string) => {
    try {
      await Share.share({
        message: `Join my health duel on Valencia Health! Use invite code: ${code}`,
        title: 'Join My Health Duel',
      });
    } catch (error) {
      console.error('[PairingScreen] Share error:', error);
    }
  };

  const handleLeaveDuel = async () => {
    if (!activeDuel) return;

    const action = hasPendingDuel ? 'Cancel' : 'Leave';
    const message = hasPendingDuel
      ? 'Are you sure you want to cancel this duel? The invite code will no longer work.'
      : 'Are you sure you want to leave this duel? This action cannot be undone.';

    Alert.alert(`${action} Duel?`, message, [
      {
        text: 'Cancel',
        style: 'cancel',
      },
      {
        text: action,
        style: 'destructive',
        onPress: async () => {
          try {
            await leaveDuel(activeDuel.id);
            Alert.alert('Success', `You have ${hasPendingDuel ? 'canceled' : 'left'} the duel.`);
          } catch (error) {
            console.error('[PairingScreen] Leave duel error:', error);
            Alert.alert(
              'Error',
              error instanceof Error ? error.message : 'Failed to leave duel'
            );
          }
        },
      },
    ]);
  };

  const renderActiveDuel = () => {
    if (!activeDuel) return null;

    return (
      <Card>
        <View className="items-center py-1">
          <View className="w-12 h-12 rounded-full mb-2 items-center justify-center bg-primary/15">
            <Ionicons
              name={hasPendingDuel ? 'hourglass-outline' : 'flash'}
              size={24}
              color="#007AFF"
            />
          </View>

          <Text className="text-[18px] font-bold text-black dark:text-white mb-1">
            {hasPendingDuel ? 'Waiting for Opponent' : 'Active Duel'}
          </Text>

          {hasPendingDuel ? (
            <>
              <Text className="text-[13px] text-[#8E8E93] text-center mb-3">
                Share your invite code with a friend
              </Text>

              <View className="bg-surface dark:bg-[#2C2C2E] px-4 py-3 rounded-xl mb-3 w-full">
                <Text className="text-[22px] font-bold text-primary text-center tracking-wider">
                  {activeDuel.inviteCode}
                </Text>
              </View>

              <View className="flex-row gap-2 w-full">
                <View className="flex-1">
                  <Button
                    title="Share"
                    onPress={() => handleShareInviteCode(activeDuel.inviteCode)}
                    variant="filled"
                    fullWidth
                    size="sm"
                  />
                </View>
                <View className="flex-1">
                  <Button
                    title="Cancel"
                    onPress={handleLeaveDuel}
                    variant="gray"
                    fullWidth
                    size="sm"
                  />
                </View>
              </View>
            </>
          ) : (
            <>
              <Text className="text-[11px] text-[#8E8E93]">
                Competing against
              </Text>
              <Text className="text-[17px] font-semibold text-black dark:text-white mb-3">
                {opponent?.displayName || 'Unknown'}
              </Text>

              <View className="bg-success/10 px-3 py-2 rounded-lg mb-3 w-full">
                <Text className="text-[12px] font-medium text-success text-center">
                  Track your daily health to earn points and win rewards!
                </Text>
              </View>

              <Button
                title="Leave Duel"
                onPress={handleLeaveDuel}
                variant="gray"
                fullWidth
                size="sm"
              />
            </>
          )}
        </View>
      </Card>
    );
  };

  const renderOptions = () => {
    return (
      <>
        {/* Create Duel */}
        <Card>
          <View className="items-center py-1">
            <View className="w-12 h-12 rounded-full mb-2 items-center justify-center bg-primary/15">
              <Ionicons name="add-circle-outline" size={24} color="#007AFF" />
            </View>

            <Text className="text-[18px] font-bold text-black dark:text-white mb-1">
              Create a Duel
            </Text>
            <Text className="text-[13px] text-[#8E8E93] text-center mb-3">
              Start a new health duel and invite a friend
            </Text>

            <Button
              title="Create Duel"
              onPress={handleCreateDuel}
              loading={isCreating}
              variant="filled"
              fullWidth
            />
          </View>
        </Card>

        {/* Divider */}
        <View className="flex-row items-center py-1">
          <View className="flex-1 h-px bg-borderLight dark:bg-[#38383A]" />
          <Text className="px-3 text-[11px] text-[#8E8E93]">or</Text>
          <View className="flex-1 h-px bg-borderLight dark:bg-[#38383A]" />
        </View>

        {/* Join Duel */}
        <Card>
          <View className="items-center py-1">
            <View className="w-12 h-12 rounded-full mb-2 items-center justify-center bg-train/15">
              <Ionicons name="people-outline" size={24} color="#34C759" />
            </View>

            <Text className="text-[18px] font-bold text-black dark:text-white mb-1">
              Join a Duel
            </Text>
            <Text className="text-[13px] text-[#8E8E93] text-center mb-3">
              Enter an invite code to join a friend's duel
            </Text>

            <View className="w-full gap-2">
              <Input
                label="Invite Code"
                value={inviteCode}
                onChangeText={(text) => setInviteCode(text.toUpperCase())}
                placeholder="XXXX-XXXX"
                autoCapitalize="characters"
                maxLength={9}
                editable={!isJoining}
              />

              <Button
                title="Join Duel"
                onPress={handleJoinDuel}
                loading={isJoining}
                variant="tinted"
                disabled={!inviteCode.trim()}
                fullWidth
              />
            </View>
          </View>
        </Card>
      </>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F2F2F7] dark:bg-black" edges={['top']}>
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 100 }}>
        {/* Header */}
        <Animated.View
          entering={FadeIn.duration(300)}
          className="px-4 pt-1 pb-2 bg-[#F2F2F7] dark:bg-black"
        >
          <Text className="text-[28px] font-bold text-black dark:text-white">
            Duel
          </Text>
          <Text className="text-[13px] text-[#8E8E93]">
            Compete with friends to stay healthy
          </Text>
        </Animated.View>

        {/* Content */}
        <Animated.View
          entering={FadeInDown.delay(100).springify()}
          className="px-4 gap-2"
        >
          {hasActiveDuel || hasPendingDuel ? renderActiveDuel() : renderOptions()}
        </Animated.View>

        {/* How It Works */}
        {!hasActiveDuel && !hasPendingDuel && (
          <Animated.View
            entering={FadeInDown.delay(200).springify()}
            className="px-4 mt-3"
          >
            <Card>
              <Text className="text-[15px] font-semibold text-black dark:text-white mb-2">
                How It Works
              </Text>
              <View className="gap-2">
                <View className="flex-row items-center">
                  <View className="w-5 h-5 rounded-full bg-primary/15 items-center justify-center mr-2">
                    <Text className="text-[10px] font-semibold text-primary">1</Text>
                  </View>
                  <Text className="text-[13px] text-black dark:text-white flex-1">
                    Create or join a duel with an invite code
                  </Text>
                </View>
                <View className="flex-row items-center">
                  <View className="w-5 h-5 rounded-full bg-primary/15 items-center justify-center mr-2">
                    <Text className="text-[10px] font-semibold text-primary">2</Text>
                  </View>
                  <Text className="text-[13px] text-black dark:text-white flex-1">
                    Track daily health (steps, workouts, sleep)
                  </Text>
                </View>
                <View className="flex-row items-center">
                  <View className="w-5 h-5 rounded-full bg-primary/15 items-center justify-center mr-2">
                    <Text className="text-[10px] font-semibold text-primary">3</Text>
                  </View>
                  <Text className="text-[13px] text-black dark:text-white flex-1">
                    Earn points and win tickets for rewards
                  </Text>
                </View>
              </View>
            </Card>
          </Animated.View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
