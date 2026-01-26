import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, RefreshControl, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import { RingsDisplay } from '@/components/rings/RingsDisplay';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { MorningBriefingCard, CoachingTipCard } from '@/components/ai';
import type { DailyScores } from '@/types/health';
import { format } from 'date-fns';
import { useSyncEngine } from '@/lib/health/useSyncEngine';
import { useDuels } from '@/lib/duels/useDuels';
import { useRecap } from '@/lib/llm/useRecap';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { supabase } from '@/lib/supabase/client';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

export default function TodayScreen() {
  const [refreshing, setRefreshing] = useState(false);
  const [userScores, setUserScores] = useState<DailyScores | null>(null);
  const [opponentScores, setOpponentScores] = useState<DailyScores | null>(null);
  const [recapText, setRecapText] = useState<string | null>(null);
  const [recapId, setRecapId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const { user } = useAuth();
  const { activeDuel, isLoading: isDuelsLoading } = useDuels();
  const {
    syncToday,
    lastSync,
    initialSyncComplete,
    syncProgress,
    error: syncError,
  } = useSyncEngine({
    duelId: activeDuel?.id,
    autoInitialSync: true,
  });
  const { getRecap, generateRecap, rateRecap, isGenerating: isGeneratingRecap } = useRecap();

  const opponentId = activeDuel
    ? activeDuel.userAId === user?.id
      ? activeDuel.userBId
      : activeDuel.userAId
    : null;

  const loadTodayData = useCallback(async () => {
    if (!user) return;

    try {
      setIsLoading(true);
      await syncToday();
      await loadUserScores();

      if (activeDuel) {
        await loadRecap();
      }
    } catch (error) {
      console.error('[TodayScreen] Failed to load today data:', error);
    } finally {
      setIsLoading(false);
    }
  }, [user, activeDuel, syncToday]);

  const loadUserScores = useCallback(async () => {
    if (!user) return;

    try {
      const today = format(new Date(), 'yyyy-MM-dd');

      const { data, error } = await supabase
        .from('daily_metrics')
        .select('*')
        .eq('user_id', user.id)
        .eq('date_local', today)
        .single();

      if (error || !data) {
        setUserScores({
          moveScore: 0,
          trainScore: 0,
          recoverScore: 0,
          vitalsBonus: 0,
          totalScore: 0,
        });
        return;
      }

      setUserScores({
        moveScore: data.move_score,
        trainScore: data.train_score,
        recoverScore: data.recover_score,
        vitalsBonus: data.vitals_bonus,
        totalScore: data.total_score,
      });
    } catch (error) {
      console.error('[TodayScreen] Failed to load user scores:', error);
      setUserScores({
        moveScore: 0,
        trainScore: 0,
        recoverScore: 0,
        vitalsBonus: 0,
        totalScore: 0,
      });
    }
  }, [user]);

  const loadOpponentScores = useCallback(async (opponentUserId: string) => {
    try {
      const today = format(new Date(), 'yyyy-MM-dd');

      const { data, error } = await supabase
        .from('daily_metrics')
        .select('*')
        .eq('user_id', opponentUserId)
        .eq('date_local', today)
        .single();

      if (error || !data) {
        setOpponentScores(null);
        return;
      }

      setOpponentScores({
        moveScore: data.move_score,
        trainScore: data.train_score,
        recoverScore: data.recover_score,
        vitalsBonus: data.vitals_bonus,
        totalScore: data.total_score,
      });
    } catch (error) {
      console.error('[TodayScreen] Failed to load opponent scores:', error);
      setOpponentScores(null);
    }
  }, []);

  const loadRecap = useCallback(async () => {
    if (!user || !activeDuel) return;

    try {
      const today = format(new Date(), 'yyyy-MM-dd');
      const recap = await getRecap(today, activeDuel.id);

      if (recap) {
        setRecapText(recap.recapText);
        setRecapId(recap.id);
      } else {
        setRecapText(null);
        setRecapId(null);
      }
    } catch (error) {
      console.error('[TodayScreen] Failed to load recap:', error);
      setRecapText(null);
      setRecapId(null);
    }
  }, [user, activeDuel, getRecap]);

  const handleGenerateRecap = useCallback(async () => {
    if (!user || !activeDuel) return;

    try {
      const today = format(new Date(), 'yyyy-MM-dd');
      const result = await generateRecap(today, activeDuel.id);
      setRecapText(result.recap);
      await loadRecap();
    } catch (error) {
      console.error('[TodayScreen] Failed to generate recap:', error);
      Alert.alert('Error', 'Failed to generate recap. Please try again.');
    }
  }, [user, activeDuel, generateRecap, loadRecap]);

  useEffect(() => {
    if (!isDuelsLoading && user) {
      loadTodayData();
    }
  }, [isDuelsLoading, user, loadTodayData]);

  useEffect(() => {
    if (activeDuel) {
      loadRecap();
    }
  }, [activeDuel, loadRecap]);

  useEffect(() => {
    if (opponentId) {
      loadOpponentScores(opponentId);
    } else {
      setOpponentScores(null);
    }
  }, [opponentId, loadOpponentScores]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await syncToday();
      await loadUserScores();

      if (opponentId) {
        await loadOpponentScores(opponentId);
      }
    } catch (error) {
      console.error('[TodayScreen] Refresh failed:', error);
      Alert.alert('Sync Error', 'Failed to refresh data. Please try again.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleRecapRating = async (rating: 1 | -1) => {
    if (!recapId) return;

    try {
      await rateRecap(recapId, rating);
      Alert.alert('Thanks!', 'Your feedback helps us improve.');
    } catch (error) {
      console.error('[TodayScreen] Failed to rate recap:', error);
    }
  };

  const displayScores = userScores || {
    moveScore: 0,
    trainScore: 0,
    recoverScore: 0,
    vitalsBonus: 0,
    totalScore: 0,
  };

  const isWinning = opponentScores ? displayScores.totalScore > opponentScores.totalScore : true;
  const scoreDifference = opponentScores
    ? Math.abs(displayScores.totalScore - opponentScores.totalScore)
    : 0;

  const opponentName = activeDuel
    ? activeDuel.userAId === user?.id
      ? activeDuel.userB?.displayName || 'Friend'
      : activeDuel.userA.displayName
    : 'Friend';

  const showSyncProgress = syncProgress && !initialSyncComplete;

  if (isLoading && !showSyncProgress) {
    return (
      <SafeAreaView className="flex-1 bg-[#F2F2F7] dark:bg-black items-center justify-center">
        <ActivityIndicator size="large" color="#007AFF" />
        <Text className="text-[15px] text-[#8E8E93] mt-4">Loading...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F2F2F7] dark:bg-black" edges={['top']}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#007AFF" />
        }
      >
        <Animated.View
          entering={FadeIn.duration(300)}
          className="px-4 pt-1 pb-2 bg-[#F2F2F7] dark:bg-black"
        >
          <Text className="text-[28px] font-bold text-black dark:text-white">Today</Text>
          <Text className="text-[13px] text-[#8E8E93]">
            {format(new Date(), 'EEEE, MMMM d')}
          </Text>
        </Animated.View>

        {showSyncProgress && (
          <View className="px-4 mb-2">
            <View className="bg-primary/10 rounded-lg px-3 py-2 flex-row items-center">
              <ActivityIndicator size="small" color="#007AFF" />
              <Text className="text-[13px] text-primary ml-2 flex-1">
                Syncing {syncProgress.current}/{syncProgress.total} days...
              </Text>
            </View>
          </View>
        )}

        <Animated.View entering={FadeInDown.delay(50).springify()} className="px-4 mb-2">
          <MorningBriefingCard />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(100).springify()} className="px-4 mb-2">
          <Card>
            <View className="w-full py-2">
              <RingsDisplay scores={displayScores} size="md" />
            </View>

            <View className="flex-row justify-between pt-3 border-t border-borderLight dark:border-[#38383A]">
              <View className="items-center flex-1">
                <Text className="text-[24px] font-bold text-primary">
                  {displayScores.totalScore}
                </Text>
                <Text className="text-[11px] text-[#8E8E93]">Total</Text>
              </View>
              <View className="items-center flex-1">
                <Text className="text-[20px] font-semibold text-move">
                  {displayScores.moveScore}
                </Text>
                <Text className="text-[11px] text-[#8E8E93]">Move</Text>
              </View>
              <View className="items-center flex-1">
                <Text className="text-[20px] font-semibold text-train">
                  {displayScores.trainScore}
                </Text>
                <Text className="text-[11px] text-[#8E8E93]">Train</Text>
              </View>
              <View className="items-center flex-1">
                <Text className="text-[20px] font-semibold text-recover">
                  {displayScores.recoverScore}
                </Text>
                <Text className="text-[11px] text-[#8E8E93]">Recover</Text>
              </View>
            </View>

            {displayScores.vitalsBonus > 0 && (
              <View className="mt-2 bg-success/10 p-2 rounded-lg">
                <Text className="text-[12px] font-medium text-success text-center">
                  +{displayScores.vitalsBonus} Vitals Bonus
                </Text>
              </View>
            )}
          </Card>
        </Animated.View>

        {activeDuel && activeDuel.status === 'active' && opponentScores && (
          <Animated.View entering={FadeInDown.delay(150).springify()} className="px-4 mb-2">
            <Card>
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-[15px] font-semibold text-black dark:text-white">
                  Head to Head
                </Text>
                <View
                  className={`px-2 py-0.5 rounded-full ${
                    isWinning ? 'bg-success/15' : 'bg-danger/15'
                  }`}
                >
                  <Text
                    className={`text-[11px] font-semibold ${
                      isWinning ? 'text-success' : 'text-danger'
                    }`}
                  >
                    {isWinning ? 'Winning' : 'Behind'}
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center">
                <View className="flex-1">
                  <Text className="text-[11px] text-[#8E8E93]">You</Text>
                  <Text className="text-[22px] font-bold text-black dark:text-white">
                    {displayScores.totalScore}
                  </Text>
                </View>

                <View className="items-center px-3">
                  <Text className="text-[11px] font-semibold text-[#8E8E93]">vs</Text>
                </View>

                <View className="flex-1 items-end">
                  <Text className="text-[11px] text-[#8E8E93]">{opponentName}</Text>
                  <Text className="text-[22px] font-bold text-black dark:text-white">
                    {opponentScores.totalScore}
                  </Text>
                </View>
              </View>

              <View className={`mt-2 p-2 rounded-lg ${isWinning ? 'bg-success/10' : 'bg-warning/10'}`}>
                <Text className={`text-[11px] font-medium text-center ${isWinning ? 'text-success' : 'text-warning'}`}>
                  {isWinning
                    ? `You're ahead by ${scoreDifference} points!`
                    : `${scoreDifference} points to catch up`}
                </Text>
              </View>
            </Card>
          </Animated.View>
        )}

        {activeDuel && activeDuel.status === 'active' && (
          <Animated.View entering={FadeInDown.delay(200).springify()} className="px-4 mb-2">
            <Card>
              <View className="flex-row items-center justify-between mb-2">
                <View className="flex-row items-center">
                  <View className="w-6 h-6 rounded-full bg-primary/15 items-center justify-center mr-2">
                    <Ionicons name="newspaper" size={12} color="#007AFF" />
                  </View>
                  <Text className="text-[15px] font-semibold text-black dark:text-white">
                    Daily Recap
                  </Text>
                </View>
                <Text className="text-[10px] text-[#8E8E93] uppercase">AI</Text>
              </View>

              {recapText ? (
                <>
                  <Text className="text-[13px] text-[#3C3C43] dark:text-[#EBEBF5] leading-5">
                    {recapText}
                  </Text>

                  <View className="flex-row items-center justify-between mt-2 pt-2 border-t border-borderLight dark:border-[#38383A]">
                    <View className="flex-row items-center">
                      <Text className="text-[11px] text-[#8E8E93] mr-2">Helpful?</Text>
                      <Button
                        title=""
                        variant="gray"
                        size="sm"
                        onPress={() => handleRecapRating(1)}
                        className="mr-1"
                        leftIcon={<Ionicons name="thumbs-up-outline" size={14} color="#007AFF" />}
                      />
                      <Button
                        title=""
                        variant="gray"
                        size="sm"
                        onPress={() => handleRecapRating(-1)}
                        leftIcon={<Ionicons name="thumbs-down-outline" size={14} color="#007AFF" />}
                      />
                    </View>
                    <Button
                      title="Refresh"
                      variant="gray"
                      size="sm"
                      onPress={handleGenerateRecap}
                      leftIcon={<Ionicons name="refresh" size={14} color="#007AFF" />}
                    />
                  </View>
                </>
              ) : (
                <View className="items-center py-2">
                  <Text className="text-[13px] text-[#8E8E93] mb-2">
                    Get your AI-powered daily summary
                  </Text>
                  <Button
                    title={isGeneratingRecap ? 'Generating...' : 'Generate Recap'}
                    variant="filled"
                    size="sm"
                    onPress={handleGenerateRecap}
                    disabled={isGeneratingRecap}
                    leftIcon={<Ionicons name="sparkles" size={14} color="#FFFFFF" />}
                  />
                </View>
              )}
            </Card>
          </Animated.View>
        )}

        <Animated.View entering={FadeInDown.delay(250).springify()} className="px-4 mb-2">
          <CoachingTipCard />
        </Animated.View>

        {(!activeDuel || activeDuel.status !== 'active') && (
          <Animated.View entering={FadeInDown.delay(300).springify()} className="px-4 mb-2">
            <Card>
              <View className="items-center py-2">
                <View className="w-10 h-10 rounded-full bg-primary/10 items-center justify-center mb-2">
                  <Ionicons name="flash" size={20} color="#007AFF" />
                </View>
                <Text className="text-[15px] font-semibold text-black dark:text-white mb-1">
                  Challenge a Friend
                </Text>
                <Text className="text-[12px] text-[#8E8E93] text-center mb-2">
                  Start a duel to compete daily and earn tickets
                </Text>
                <Button
                  title="Start a Duel"
                  variant="filled"
                  size="sm"
                  onPress={() => router.push('/(tabs)/pairing')}
                />
              </View>
            </Card>
          </Animated.View>
        )}

        {syncError && (
          <Animated.View entering={FadeInDown.delay(350).springify()} className="px-4 mb-2">
            <View className="bg-warning/10 rounded-lg px-3 py-2 flex-row items-center">
              <Ionicons name="warning-outline" size={16} color="#F59E0B" />
              <Text className="text-[12px] text-warning ml-2 flex-1">{syncError}</Text>
            </View>
          </Animated.View>
        )}

        <Animated.View entering={FadeInDown.delay(400).springify()} className="px-4 mt-1">
          <Text className="text-[10px] text-[#8E8E93] text-center">
            {lastSync ? `Last sync ${format(lastSync, 'h:mm a')}` : 'Pull to refresh'}
          </Text>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}
