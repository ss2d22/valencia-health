import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, Text, ScrollView, ActivityIndicator, TouchableOpacity, Pressable, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  FadeInDown,
  FadeIn,
  FadeInUp,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withDelay,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Card } from '@/components/ui/Card';
import { SportyScreenHeader } from '@/components/layout/SportyScreenHeader';
import { useDuels } from '@/lib/duels/useDuels';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { supabase } from '@/lib/supabase/client';
import { format, subDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns';
import type { DailyScores } from '@/types/health';
import * as Haptics from 'expo-haptics';

const USER_COLOR_LIGHT = '#16a34a';
const USER_COLOR_DARK = '#d6fe51';
const OPPONENT_COLOR = '#f59e0b';

type ViewMode = 'daily' | 'weekly' | 'monthly';
type TabType = 'scores' | 'health';

interface DailyMetric {
  date: string;
  scores: DailyScores;
  // Raw health data
  steps: number;
  activeCalories: number;
  totalWorkoutMinutes: number;
  totalSleepMinutes: number;
  restingHR: number | null;
  hrv: number | null;
  vo2Max: number | null;
}

export default function CompareScreen() {
  const colorScheme = useColorScheme();
  const USER_COLOR = colorScheme === 'dark' ? USER_COLOR_DARK : USER_COLOR_LIGHT;

  const [viewMode, setViewMode] = useState<ViewMode>('daily');
  const [activeTab, setActiveTab] = useState<TabType>('scores');
  const [isLoading, setIsLoading] = useState(true);
  const [userMetrics, setUserMetrics] = useState<DailyMetric[]>([]);
  const [opponentMetrics, setOpponentMetrics] = useState<DailyMetric[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date());

  const { user } = useAuth();
  const { activeDuel, isLoading: isDuelsLoading } = useDuels();

  const handleTabChange = (tab: TabType) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setActiveTab(tab);
  };

  const opponentId = activeDuel
    ? activeDuel.userAId === user?.id
      ? activeDuel.userBId
      : activeDuel.userAId
    : null;

  const opponentName = activeDuel
    ? activeDuel.userAId === user?.id
      ? activeDuel.userB?.displayName || 'Opponent'
      : activeDuel.userA.displayName
    : 'Opponent';

  useEffect(() => {
    loadComparisonData();
  }, [viewMode, selectedDate, opponentId]);

  const loadComparisonData = useCallback(async () => {
    if (!user || !opponentId) {
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);

      const { startDate, endDate } = getDateRange(viewMode, selectedDate);

      const { data: userData, error: userError } = await supabase
        .from('daily_metrics')
        .select('*')
        .eq('user_id', user.id)
        .gte('date_local', format(startDate, 'yyyy-MM-dd'))
        .lte('date_local', format(endDate, 'yyyy-MM-dd'))
        .order('date_local', { ascending: true });

      if (userError) throw userError;

      const { data: opponentData, error: opponentError } = await supabase
        .from('daily_metrics')
        .select('*')
        .eq('user_id', opponentId)
        .gte('date_local', format(startDate, 'yyyy-MM-dd'))
        .lte('date_local', format(endDate, 'yyyy-MM-dd'))
        .order('date_local', { ascending: true });

      if (opponentError) throw opponentError;

      setUserMetrics(
        (userData || []).map((d) => ({
          date: d.date_local,
          scores: {
            moveScore: d.move_score,
            trainScore: d.train_score,
            recoverScore: d.recover_score,
            vitalsBonus: d.vitals_bonus,
            totalScore: d.total_score,
          },
          steps: d.steps || 0,
          activeCalories: d.active_calories_kcal || 0,
          totalWorkoutMinutes: d.total_workout_minutes || 0,
          totalSleepMinutes: d.total_sleep_minutes || 0,
          restingHR: d.resting_hr,
          hrv: d.hrv,
          vo2Max: d.vo2_max,
        }))
      );

      setOpponentMetrics(
        (opponentData || []).map((d) => ({
          date: d.date_local,
          scores: {
            moveScore: d.move_score,
            trainScore: d.train_score,
            recoverScore: d.recover_score,
            vitalsBonus: d.vitals_bonus,
            totalScore: d.total_score,
          },
          steps: d.steps || 0,
          activeCalories: d.active_calories_kcal || 0,
          totalWorkoutMinutes: d.total_workout_minutes || 0,
          totalSleepMinutes: d.total_sleep_minutes || 0,
          restingHR: d.resting_hr,
          hrv: d.hrv,
          vo2Max: d.vo2_max,
        }))
      );
    } catch (error) {
      console.error('[CompareScreen] Error loading data:', error);
    } finally {
      setIsLoading(false);
    }
  }, [user, opponentId, viewMode, selectedDate]);

  const getDateRange = (
    mode: ViewMode,
    date: Date
  ): { startDate: Date; endDate: Date } => {
    switch (mode) {
      case 'daily':
        return {
          startDate: subDays(date, 6),
          endDate: date,
        };
      case 'weekly':
        return {
          startDate: startOfWeek(subDays(date, 28)),
          endDate: endOfWeek(date),
        };
      case 'monthly':
        return {
          startDate: startOfMonth(subDays(date, 90)),
          endDate: endOfMonth(date),
        };
    }
  };

  const calculateStats = (metrics: DailyMetric[]) => {
    if (metrics.length === 0) {
      return {
        avgTotalScore: 0,
        avgMoveScore: 0,
        avgTrainScore: 0,
        avgRecoverScore: 0,
        totalDays: 0,
      };
    }

    const sum = metrics.reduce(
      (acc, m) => ({
        total: acc.total + m.scores.totalScore,
        move: acc.move + m.scores.moveScore,
        train: acc.train + m.scores.trainScore,
        recover: acc.recover + m.scores.recoverScore,
      }),
      { total: 0, move: 0, train: 0, recover: 0 }
    );

    return {
      avgTotalScore: Math.round(sum.total / metrics.length),
      avgMoveScore: Math.round(sum.move / metrics.length),
      avgTrainScore: Math.round(sum.train / metrics.length),
      avgRecoverScore: Math.round(sum.recover / metrics.length),
      totalDays: metrics.length,
    };
  };

  const userStats = calculateStats(userMetrics);
  const opponentStats = calculateStats(opponentMetrics);

  const winLossRecord = userMetrics.reduce(
    (acc, userMetric) => {
      const opponentMetric = opponentMetrics.find((m) => m.date === userMetric.date);
      if (opponentMetric) {
        if (userMetric.scores.totalScore > opponentMetric.scores.totalScore) {
          acc.wins++;
        } else if (userMetric.scores.totalScore < opponentMetric.scores.totalScore) {
          acc.losses++;
        } else {
          acc.ties++;
        }
      }
      return acc;
    },
    { wins: 0, losses: 0, ties: 0 }
  );

  if (!isDuelsLoading && !activeDuel) {
    return (
      <SafeAreaView className="flex-1 bg-black" edges={['top']}>
        <SportyScreenHeader title="Compare" subtitle="You vs your opponent" />
        <View className="flex-1 items-center justify-center px-6">
          <View className="w-12 h-12 rounded-full bg-white/10 items-center justify-center mb-2">
            <Ionicons name="stats-chart-outline" size={24} color="rgba(255,255,255,0.5)" />
          </View>
          <Text className="text-[18px] font-bold text-white mb-1 text-center">
            No Active Duel
          </Text>
          <Text className="text-[13px] text-white/50 text-center">
            Create or join a duel to compare progress.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (isLoading || isDuelsLoading) {
    return (
      <SafeAreaView className="flex-1 bg-black items-center justify-center">
        <ActivityIndicator size="large" color={USER_COLOR} />
        <Text className="text-[15px] text-white/60 mt-4">Loading comparison...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-black" edges={['top']}>
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 100 }}>
        <SportyScreenHeader
          title="Compare"
          subtitle={`You vs ${opponentName}`}
        />

        <Animated.View
          entering={FadeInDown.delay(100).springify()}
          className="px-4 mb-2"
        >
          <View className="flex-row bg-white/10 rounded-2xl p-1.5">
            <Pressable
              onPress={() => handleTabChange('scores')}
              className={`flex-1 flex-row items-center justify-center py-2.5 rounded-xl ${
                activeTab === 'scores' ? 'bg-primary-dark/20' : ''
              }`}
            >
              <Ionicons
                name="trophy"
                size={16}
                color={activeTab === 'scores' ? USER_COLOR : 'rgba(255,255,255,0.5)'}
              />
              <Text
                className={`text-[13px] font-medium ml-1.5 ${
                  activeTab === 'scores' ? 'text-primary-dark' : 'text-white/50'
                }`}
              >
                Scores
              </Text>
            </Pressable>
            <Pressable
              onPress={() => handleTabChange('health')}
              className={`flex-1 flex-row items-center justify-center py-2.5 rounded-xl ${
                activeTab === 'health' ? 'bg-primary-dark/20' : ''
              }`}
            >
              <Ionicons
                name="heart"
                size={16}
                color={activeTab === 'health' ? '#FF2D55' : 'rgba(255,255,255,0.5)'}
              />
              <Text
                className={`text-[13px] font-medium ml-1.5 ${
                  activeTab === 'health' ? 'text-move' : 'text-white/50'
                }`}
              >
                Health Stats
              </Text>
            </Pressable>
          </View>
        </Animated.View>

        <Animated.View
          entering={FadeInDown.delay(150).springify()}
          className="px-4 mb-2"
        >
          <View className="flex-row bg-white/10 rounded-2xl p-1.5">
            {(['daily', 'weekly', 'monthly'] as ViewMode[]).map((mode) => (
              <TouchableOpacity
                key={mode}
                onPress={() => setViewMode(mode)}
                className={`flex-1 py-2 rounded-xl ${
                  viewMode === mode ? 'bg-primary-dark/20' : ''
                }`}
                style={viewMode === mode ? {
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 1 },
                  shadowOpacity: 0.1,
                  shadowRadius: 2,
                } : {}}
              >
                <Text
                  className={`text-[12px] font-medium text-center ${
                    viewMode === mode
                      ? 'text-white'
                      : 'text-white/50'
                  }`}
                >
                  {mode.charAt(0).toUpperCase() + mode.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Animated.View>

        {activeTab === 'scores' ? (
          <>
        <Animated.View
          entering={FadeInDown.delay(200).springify()}
          className="px-4 mb-2"
        >
          <Card>
            <Text className="text-[15px] font-semibold text-black dark:text-white mb-2">
              Head-to-Head Record
            </Text>
            <View className="flex-row justify-around">
              <View className="items-center">
                <Text className="text-[24px] font-bold text-success">
                  {winLossRecord.wins}
                </Text>
                <Text className="text-[11px] text-[#8E8E93]">
                  Wins
                </Text>
              </View>
              <View className="w-px h-10 bg-borderLight dark:bg-[#38383A]" />
              <View className="items-center">
                <Text className="text-[24px] font-bold text-[#8E8E93]">
                  {winLossRecord.ties}
                </Text>
                <Text className="text-[11px] text-[#8E8E93]">
                  Ties
                </Text>
              </View>
              <View className="w-px h-10 bg-borderLight dark:bg-[#38383A]" />
              <View className="items-center">
                <Text className="text-[24px] font-bold text-danger">
                  {winLossRecord.losses}
                </Text>
                <Text className="text-[11px] text-[#8E8E93]">
                  Losses
                </Text>
              </View>
            </View>
          </Card>
        </Animated.View>

        <Animated.View
          entering={FadeInDown.delay(300).springify()}
          className="px-4 mb-2"
        >
          <Card>
            <Text className="text-[15px] font-semibold text-black dark:text-white mb-2">
              Average Scores
            </Text>

            <View className="mb-2">
              <View className="flex-row justify-between mb-1">
                <Text className="text-[11px] text-[#8E8E93]">
                  Total Score
                </Text>
              </View>
              <View className="flex-row justify-between mb-1">
                <Text className="text-[13px] font-semibold text-primary">
                  You: {userStats.avgTotalScore}
                </Text>
                <Text className="text-[13px] font-medium text-[#8E8E93]">
                  {opponentName}: {opponentStats.avgTotalScore}
                </Text>
              </View>
              <View className="h-1.5 bg-[#F2F2F7] dark:bg-[#2C2C2E] rounded-full overflow-hidden flex-row">
                <View
                  className="bg-primary rounded-full"
                  style={{
                    width: `${
                      userStats.avgTotalScore + opponentStats.avgTotalScore > 0
                        ? (userStats.avgTotalScore /
                            (userStats.avgTotalScore + opponentStats.avgTotalScore)) *
                          100
                        : 50
                    }%`,
                  }}
                />
              </View>
            </View>

            <View className="mb-2">
              <View className="flex-row justify-between mb-1">
                <View className="flex-row items-center">
                  <View className="w-2 h-2 rounded-full bg-move mr-1" />
                  <Text className="text-[11px] text-[#8E8E93]">Move</Text>
                </View>
              </View>
              <View className="flex-row justify-between mb-1">
                <Text className="text-[13px] font-semibold text-move">
                  {userStats.avgMoveScore}
                </Text>
                <Text className="text-[13px] font-medium text-[#8E8E93]">
                  {opponentStats.avgMoveScore}
                </Text>
              </View>
              <View className="h-1.5 bg-[#F2F2F7] dark:bg-[#2C2C2E] rounded-full overflow-hidden flex-row">
                <View
                  className="bg-move rounded-full"
                  style={{
                    width: `${
                      userStats.avgMoveScore + opponentStats.avgMoveScore > 0
                        ? (userStats.avgMoveScore /
                            (userStats.avgMoveScore + opponentStats.avgMoveScore)) *
                          100
                        : 50
                    }%`,
                  }}
                />
              </View>
            </View>

            <View className="mb-2">
              <View className="flex-row justify-between mb-1">
                <View className="flex-row items-center">
                  <View className="w-2 h-2 rounded-full bg-train mr-1" />
                  <Text className="text-[11px] text-[#8E8E93]">Train</Text>
                </View>
              </View>
              <View className="flex-row justify-between mb-1">
                <Text className="text-[13px] font-semibold text-train">
                  {userStats.avgTrainScore}
                </Text>
                <Text className="text-[13px] font-medium text-[#8E8E93]">
                  {opponentStats.avgTrainScore}
                </Text>
              </View>
              <View className="h-1.5 bg-[#F2F2F7] dark:bg-[#2C2C2E] rounded-full overflow-hidden flex-row">
                <View
                  className="bg-train rounded-full"
                  style={{
                    width: `${
                      userStats.avgTrainScore + opponentStats.avgTrainScore > 0
                        ? (userStats.avgTrainScore /
                            (userStats.avgTrainScore + opponentStats.avgTrainScore)) *
                          100
                        : 50
                    }%`,
                  }}
                />
              </View>
            </View>

            <View>
              <View className="flex-row justify-between mb-1">
                <View className="flex-row items-center">
                  <View className="w-2 h-2 rounded-full bg-recover mr-1" />
                  <Text className="text-[11px] text-[#8E8E93]">Recover</Text>
                </View>
              </View>
              <View className="flex-row justify-between mb-1">
                <Text className="text-[13px] font-semibold text-recover">
                  {userStats.avgRecoverScore}
                </Text>
                <Text className="text-[13px] font-medium text-[#8E8E93]">
                  {opponentStats.avgRecoverScore}
                </Text>
              </View>
              <View className="h-1.5 bg-[#F2F2F7] dark:bg-[#2C2C2E] rounded-full overflow-hidden flex-row">
                <View
                  className="bg-recover rounded-full"
                  style={{
                    width: `${
                      userStats.avgRecoverScore + opponentStats.avgRecoverScore > 0
                        ? (userStats.avgRecoverScore /
                            (userStats.avgRecoverScore + opponentStats.avgRecoverScore)) *
                          100
                        : 50
                    }%`,
                  }}
                />
              </View>
            </View>
          </Card>
        </Animated.View>

        <Animated.View
          entering={FadeInDown.delay(400).springify()}
          className="px-4 mb-2"
        >
          <Card>
            <Text className="text-[15px] font-semibold text-black dark:text-white mb-2">
              Daily Breakdown
            </Text>

            {userMetrics.length === 0 && opponentMetrics.length === 0 ? (
              <Text className="text-[13px] text-[#8E8E93] text-center py-2">
                No data available for this period
              </Text>
            ) : (
              <View>
                {userMetrics.map((userMetric, index) => {
                  const opponentMetric = opponentMetrics.find(
                    (m) => m.date === userMetric.date
                  );
                  const isWinning = opponentMetric
                    ? userMetric.scores.totalScore > opponentMetric.scores.totalScore
                    : true;
                  const isTie = opponentMetric
                    ? userMetric.scores.totalScore === opponentMetric.scores.totalScore
                    : false;

                  return (
                    <View
                      key={userMetric.date}
                      className={`py-2 ${
                        index < userMetrics.length - 1
                          ? 'border-b border-borderLight dark:border-[#38383A]'
                          : ''
                      }`}
                    >
                      <View className="flex-row justify-between items-center mb-1">
                        <Text className="text-[13px] font-medium text-black dark:text-white">
                          {format(new Date(userMetric.date), 'EEE, MMM d')}
                        </Text>
                        <View
                          className={`px-1.5 py-0.5 rounded ${
                            isTie
                              ? 'bg-[#F2F2F7] dark:bg-[#2C2C2E]'
                              : isWinning
                              ? 'bg-success/15'
                              : 'bg-danger/15'
                          }`}
                        >
                          <Text
                            className={`text-[9px] font-semibold ${
                              isTie
                                ? 'text-[#8E8E93]'
                                : isWinning
                                ? 'text-success'
                                : 'text-danger'
                            }`}
                          >
                            {isTie ? 'TIE' : isWinning ? 'WIN' : 'LOSS'}
                          </Text>
                        </View>
                      </View>
                      <View className="flex-row justify-between">
                        <Text className="text-[11px] text-[#8E8E93]">
                          You: <Text className="font-semibold text-black dark:text-white">{userMetric.scores.totalScore}</Text>
                        </Text>
                        <Text className="text-[11px] text-[#8E8E93]">
                          {opponentName}: <Text className="font-medium">{opponentMetric?.scores.totalScore || 'N/A'}</Text>
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </Card>
        </Animated.View>
          </>
        ) : (
          <HealthStatsTab
            userMetrics={userMetrics}
            opponentMetrics={opponentMetrics}
            opponentName={opponentName}
            userColor={USER_COLOR}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// Animated Bar Component for Charts
function AnimatedBar({
  height,
  color,
  delay = 0,
}: {
  height: number;
  color: string;
  delay?: number;
}) {
  const animatedHeight = useSharedValue(0);

  useEffect(() => {
    animatedHeight.value = withDelay(
      delay,
      withSpring(height, { damping: 15, stiffness: 100 })
    );
  }, [height, delay]);

  const animatedStyle = useAnimatedStyle(() => ({
    height: animatedHeight.value,
  }));

  return (
    <Animated.View
      style={[
        animatedStyle,
        {
          width: 8,
          backgroundColor: color,
          borderRadius: 4,
          minHeight: 2,
        },
      ]}
    />
  );
}

// Chart Card Component
function ComparisonChart({
  title,
  icon,
  iconColor,
  userMetrics,
  opponentMetrics,
  dataKey,
  unit,
  formatValue,
  opponentName,
  higherIsBetter = true,
  userColor,
}: {
  title: string;
  icon: string;
  iconColor: string;
  userMetrics: DailyMetric[];
  opponentMetrics: DailyMetric[];
  dataKey: keyof DailyMetric;
  unit: string;
  formatValue?: (val: number) => string;
  opponentName: string;
  higherIsBetter?: boolean;
  userColor: string;
}) {
  const chartData = useMemo(() => {
    const allDates = [...new Set([
      ...userMetrics.map(m => m.date),
      ...opponentMetrics.map(m => m.date),
    ])].sort();

    return allDates.slice(-7).map(date => {
      const userMetric = userMetrics.find(m => m.date === date);
      const oppMetric = opponentMetrics.find(m => m.date === date);
      return {
        date,
        userValue: (userMetric?.[dataKey] as number) ?? 0,
        oppValue: (oppMetric?.[dataKey] as number) ?? 0,
      };
    });
  }, [userMetrics, opponentMetrics, dataKey]);

  const maxValue = useMemo(() => {
    const allValues = chartData.flatMap(d => [d.userValue, d.oppValue]);
    return Math.max(...allValues, 1);
  }, [chartData]);

  const userAvg = useMemo(() => {
    const values = chartData.map(d => d.userValue).filter(v => v > 0);
    return values.length > 0 ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0;
  }, [chartData]);

  const oppAvg = useMemo(() => {
    const values = chartData.map(d => d.oppValue).filter(v => v > 0);
    return values.length > 0 ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0;
  }, [chartData]);

  const userWins = higherIsBetter ? userAvg > oppAvg : userAvg < oppAvg && userAvg > 0;

  const CHART_HEIGHT = 120;

  return (
    <Card>
      {/* Header */}
      <View className="flex-row items-center justify-between mb-4">
        <View className="flex-row items-center">
          <View
            className="w-8 h-8 rounded-full items-center justify-center mr-2"
            style={{ backgroundColor: `${iconColor}20` }}
          >
            <Ionicons name={icon as any} size={16} color={iconColor} />
          </View>
          <Text className="text-[15px] font-semibold text-black dark:text-white">{title}</Text>
        </View>
      </View>

      {/* Average Stats */}
      <View className="flex-row mb-4">
        <View className="flex-1">
          <View className="flex-row items-center mb-1">
            <View className="w-3 h-3 rounded-sm mr-2" style={{ backgroundColor: userColor }} />
            <Text className="text-[11px] text-[#8E8E93]">You</Text>
          </View>
          <Text className={`text-[24px] font-bold ${userWins ? 'text-primary' : 'text-black dark:text-white'}`}>
            {formatValue ? formatValue(userAvg) : userAvg.toLocaleString()}
          </Text>
          <Text className="text-[11px] text-[#8E8E93]">{unit} avg</Text>
        </View>
        <View className="w-px bg-borderLight dark:bg-[#38383A] mx-3" />
        <View className="flex-1">
          <View className="flex-row items-center mb-1">
            <View className="w-3 h-3 rounded-sm mr-2" style={{ backgroundColor: OPPONENT_COLOR }} />
            <Text className="text-[11px] text-[#8E8E93]">{opponentName}</Text>
          </View>
          <Text className={`text-[24px] font-bold ${!userWins && oppAvg > 0 ? 'text-warning' : 'text-[#8E8E93]'}`}>
            {formatValue ? formatValue(oppAvg) : oppAvg.toLocaleString()}
          </Text>
          <Text className="text-[11px] text-[#8E8E93]">{unit} avg</Text>
        </View>
      </View>

      {/* Chart */}
      <View className="bg-[#F2F2F7] dark:bg-[#2C2C2E] rounded-xl p-3">
        <View style={{ height: CHART_HEIGHT }} className="flex-row items-end justify-around">
          {chartData.map((data, index) => (
            <View key={data.date} className="items-center">
              <View className="flex-row items-end" style={{ height: CHART_HEIGHT - 20 }}>
                <AnimatedBar
                  height={(data.userValue / maxValue) * (CHART_HEIGHT - 20)}
                  color={userColor}
                  delay={index * 50}
                />
                <View className="w-1" />
                <AnimatedBar
                  height={(data.oppValue / maxValue) * (CHART_HEIGHT - 20)}
                  color={OPPONENT_COLOR}
                  delay={index * 50 + 25}
                />
              </View>
              <Text className="text-[9px] text-[#8E8E93] mt-1">
                {format(new Date(data.date), 'EEE').charAt(0)}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </Card>
  );
}

// Vitals Gauge Component
function VitalsGauge({
  label,
  icon,
  iconColor,
  userValue,
  oppValue,
  unit,
  higherIsBetter = true,
  userColor,
}: {
  label: string;
  icon: string;
  iconColor: string;
  userValue: number | null;
  oppValue: number | null;
  unit: string;
  higherIsBetter?: boolean;
  userColor: string;
}) {
  const userWins = useMemo(() => {
    if (userValue === null || oppValue === null) return false;
    return higherIsBetter ? userValue > oppValue : userValue < oppValue;
  }, [userValue, oppValue, higherIsBetter]);

  const barWidth = useSharedValue(0);

  useEffect(() => {
    if (userValue !== null && oppValue !== null) {
      const total = userValue + oppValue;
      const userPercent = total > 0 ? (userValue / total) * 100 : 50;
      barWidth.value = withSpring(userPercent, { damping: 15, stiffness: 100 });
    } else {
      barWidth.value = withSpring(50, { damping: 15, stiffness: 100 });
    }
  }, [userValue, oppValue]);

  const barStyle = useAnimatedStyle(() => ({
    width: `${barWidth.value}%`,
  }));

  return (
    <View className="py-3 border-b border-borderLight dark:border-[#38383A] last:border-b-0">
      <View className="flex-row items-center mb-2">
        <View
          className="w-7 h-7 rounded-full items-center justify-center mr-2"
          style={{ backgroundColor: `${iconColor}20` }}
        >
          <Ionicons name={icon as any} size={14} color={iconColor} />
        </View>
        <Text className="text-[13px] font-medium text-black dark:text-white flex-1">{label}</Text>
      </View>

      <View className="flex-row items-center justify-between mb-2">
        <View className="flex-row items-center">
          <View className="w-2.5 h-2.5 rounded-sm mr-1.5" style={{ backgroundColor: userColor }} />
          <Text className={`text-[18px] font-bold ${userWins ? 'text-primary' : 'text-black dark:text-white'}`}>
            {userValue ?? '—'}
          </Text>
          <Text className="text-[11px] text-[#8E8E93] ml-1">{unit}</Text>
        </View>
        <View className="flex-row items-center">
          <Text className={`text-[18px] font-bold ${!userWins && oppValue !== null ? 'text-warning' : 'text-[#8E8E93]'}`}>
            {oppValue ?? '—'}
          </Text>
          <Text className="text-[11px] text-[#8E8E93] ml-1">{unit}</Text>
          <View className="w-2.5 h-2.5 rounded-sm ml-1.5" style={{ backgroundColor: OPPONENT_COLOR }} />
        </View>
      </View>

      {/* Comparison Bar */}
      <View className="h-2 bg-[#F2F2F7] dark:bg-[#2C2C2E] rounded-full overflow-hidden flex-row">
        <Animated.View
          style={[barStyle, { backgroundColor: userColor }]}
          className="h-full rounded-l-full"
        />
        <View style={{ backgroundColor: OPPONENT_COLOR }} className="flex-1 h-full rounded-r-full" />
      </View>
    </View>
  );
}

// Health Stats Comparison Component
function HealthStatsTab({
  userMetrics,
  opponentMetrics,
  opponentName,
  userColor,
}: {
  userMetrics: DailyMetric[];
  opponentMetrics: DailyMetric[];
  opponentName: string;
  userColor: string;
}) {
  const formatSleep = (mins: number) => {
    const hours = Math.floor(mins / 60);
    const minutes = mins % 60;
    return `${hours}h ${minutes}m`;
  };

  // Calculate averages for vitals
  const calculateVitalAvg = (metrics: DailyMetric[], key: 'restingHR' | 'hrv' | 'vo2Max') => {
    const values = metrics.map(m => m[key]).filter((v): v is number => v !== null);
    return values.length > 0 ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;
  };

  const userRestingHR = calculateVitalAvg(userMetrics, 'restingHR');
  const oppRestingHR = calculateVitalAvg(opponentMetrics, 'restingHR');
  const userHRV = calculateVitalAvg(userMetrics, 'hrv');
  const oppHRV = calculateVitalAvg(opponentMetrics, 'hrv');
  const userVO2 = calculateVitalAvg(userMetrics, 'vo2Max');
  const oppVO2 = calculateVitalAvg(opponentMetrics, 'vo2Max');

  return (
    <>
      {/* Legend */}
      <Animated.View
        entering={FadeInUp.springify()}
        className="px-4 mb-3"
      >
        <View className="flex-row items-center justify-center bg-white dark:bg-[#1C1C1E] rounded-xl py-2 px-4">
          <View className="flex-row items-center mr-6">
            <View className="w-4 h-4 rounded mr-2" style={{ backgroundColor: userColor }} />
            <Text className="text-[13px] font-medium text-black dark:text-white">You</Text>
          </View>
          <View className="flex-row items-center">
            <View className="w-4 h-4 rounded mr-2" style={{ backgroundColor: OPPONENT_COLOR }} />
            <Text className="text-[13px] font-medium text-[#8E8E93]">{opponentName}</Text>
          </View>
        </View>
      </Animated.View>

      {/* Steps Chart */}
      <Animated.View
        entering={FadeInUp.delay(50).springify()}
        className="px-4 mb-3"
      >
        <ComparisonChart
          title="Daily Steps"
          icon="footsteps"
          iconColor="#FF9500"
          userMetrics={userMetrics}
          opponentMetrics={opponentMetrics}
          dataKey="steps"
          unit="steps"
          opponentName={opponentName}
          userColor={userColor}
        />
      </Animated.View>

      {/* Calories Chart */}
      <Animated.View
        entering={FadeInUp.delay(100).springify()}
        className="px-4 mb-3"
      >
        <ComparisonChart
          title="Active Calories"
          icon="flame"
          iconColor="#FF3B30"
          userMetrics={userMetrics}
          opponentMetrics={opponentMetrics}
          dataKey="activeCalories"
          unit="kcal"
          opponentName={opponentName}
          userColor={userColor}
        />
      </Animated.View>

      {/* Workout Chart */}
      <Animated.View
        entering={FadeInUp.delay(150).springify()}
        className="px-4 mb-3"
      >
        <ComparisonChart
          title="Workout Time"
          icon="barbell"
          iconColor="#34C759"
          userMetrics={userMetrics}
          opponentMetrics={opponentMetrics}
          dataKey="totalWorkoutMinutes"
          unit="min"
          opponentName={opponentName}
          userColor={userColor}
        />
      </Animated.View>

      {/* Sleep Chart */}
      <Animated.View
        entering={FadeInUp.delay(200).springify()}
        className="px-4 mb-3"
      >
        <ComparisonChart
          title="Sleep Duration"
          icon="moon"
          iconColor="#5856D6"
          userMetrics={userMetrics}
          opponentMetrics={opponentMetrics}
          dataKey="totalSleepMinutes"
          unit="min"
          formatValue={(val) => formatSleep(val)}
          opponentName={opponentName}
          userColor={userColor}
        />
      </Animated.View>

      {/* Vitals Card */}
      <Animated.View
        entering={FadeInUp.delay(250).springify()}
        className="px-4 mb-3"
      >
        <Card>
          <View className="flex-row items-center mb-3">
            <View className="w-8 h-8 rounded-full bg-danger/15 items-center justify-center mr-2">
              <Ionicons name="heart" size={18} color="#FF2D55" />
            </View>
            <Text className="text-[15px] font-semibold text-black dark:text-white">
              Vitals Comparison
            </Text>
          </View>

          <VitalsGauge
            label="Resting Heart Rate"
            icon="pulse"
            iconColor="#FF2D55"
            userValue={userRestingHR}
            oppValue={oppRestingHR}
            unit="bpm"
            higherIsBetter={false}
            userColor={userColor}
          />

          <VitalsGauge
            label="Heart Rate Variability"
            icon="analytics"
            iconColor="#AF52DE"
            userValue={userHRV}
            oppValue={oppHRV}
            unit="ms"
            higherIsBetter={true}
            userColor={userColor}
          />

          <VitalsGauge
            label="VO2 Max"
            icon="speedometer"
            iconColor="#30D158"
            userValue={userVO2}
            oppValue={oppVO2}
            unit="ml/kg/min"
            higherIsBetter={true}
            userColor={userColor}
          />
        </Card>
      </Animated.View>

      {/* Info Card */}
      <Animated.View
        entering={FadeInUp.delay(300).springify()}
        className="px-4 mb-3"
      >
        <Card variant="inset">
          <View className="flex-row items-center">
            <Ionicons name="information-circle" size={18} color="#8E8E93" />
            <Text className="text-[12px] text-[#8E8E93] ml-2 flex-1">
              Charts show the last 7 days. Vitals may not be available for all days.
            </Text>
          </View>
        </Card>
      </Animated.View>
    </>
  );
}
