import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, ActivityIndicator, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { supabase } from '@/lib/supabase/client';
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  subMonths,
  addMonths,
  startOfWeek,
  endOfWeek,
} from 'date-fns';
import type { DailyScores } from '@/types/health';

interface DayData {
  date: Date;
  scores: DailyScores | null;
}

export default function HistoryScreen() {
  const [isLoading, setIsLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [monthData, setMonthData] = useState<DayData[]>([]);
  const [selectedDayScores, setSelectedDayScores] = useState<DailyScores | null>(null);

  const { user } = useAuth();

  useEffect(() => {
    loadMonthData();
  }, [currentMonth, user]);

  const loadMonthData = useCallback(async () => {
    if (!user) {
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);

      const monthStart = startOfMonth(currentMonth);
      const monthEnd = endOfMonth(currentMonth);

      const calendarStart = startOfWeek(monthStart);
      const calendarEnd = endOfWeek(monthEnd);

      const { data, error } = await supabase
        .from('daily_metrics')
        .select('*')
        .eq('user_id', user.id)
        .gte('date_local', format(calendarStart, 'yyyy-MM-dd'))
        .lte('date_local', format(calendarEnd, 'yyyy-MM-dd'));

      if (error) throw error;

      const scoresMap = new Map<string, DailyScores>();
      (data || []).forEach((d) => {
        scoresMap.set(d.date_local, {
          moveScore: d.move_score,
          trainScore: d.train_score,
          recoverScore: d.recover_score,
          vitalsBonus: d.vitals_bonus,
          totalScore: d.total_score,
        });
      });

      const allDays = eachDayOfInterval({ start: calendarStart, end: calendarEnd });
      const dayData: DayData[] = allDays.map((date) => ({
        date,
        scores: scoresMap.get(format(date, 'yyyy-MM-dd')) || null,
      }));

      setMonthData(dayData);
    } catch (error) {
      console.error('[HistoryScreen] Error loading month data:', error);
    } finally {
      setIsLoading(false);
    }
  }, [user, currentMonth]);

  const handleDayPress = (dayData: DayData) => {
    if (dayData.scores && isSameMonth(dayData.date, currentMonth)) {
      setSelectedDay(dayData.date);
      setSelectedDayScores(dayData.scores);
    }
  };

  const goToPreviousMonth = () => {
    setCurrentMonth(subMonths(currentMonth, 1));
    setSelectedDay(null);
    setSelectedDayScores(null);
  };

  const goToNextMonth = () => {
    setCurrentMonth(addMonths(currentMonth, 1));
    setSelectedDay(null);
    setSelectedDayScores(null);
  };

  const getHeatmapColor = (scores: DailyScores | null): string => {
    if (!scores) return 'bg-[#F2F2F7] dark:bg-[#2C2C2E]';

    const total = scores.totalScore;
    if (total >= 250) return 'bg-success';
    if (total >= 200) return 'bg-success/80';
    if (total >= 150) return 'bg-warning/70';
    if (total >= 100) return 'bg-warning/40';
    return 'bg-[#E5E5EA] dark:bg-[#3A3A3C]';
  };

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-[#F2F2F7] dark:bg-black items-center justify-center">
        <ActivityIndicator size="large" color="#007AFF" />
        <Text className="text-[15px] text-[#8E8E93] mt-4">Loading history...</Text>
      </SafeAreaView>
    );
  }

  const weeks: DayData[][] = [];
  for (let i = 0; i < monthData.length; i += 7) {
    weeks.push(monthData.slice(i, i + 7));
  }

  const monthScores = monthData.filter((d) => d.scores && isSameMonth(d.date, currentMonth));
  const monthStats = monthScores.length > 0
    ? {
        totalDays: monthScores.length,
        avgScore: Math.round(
          monthScores.reduce((sum, d) => sum + (d.scores?.totalScore || 0), 0) /
            monthScores.length
        ),
        bestScore: Math.max(...monthScores.map((d) => d.scores?.totalScore || 0)),
        totalMove: monthScores.reduce((sum, d) => sum + (d.scores?.moveScore || 0), 0),
        totalTrain: monthScores.reduce((sum, d) => sum + (d.scores?.trainScore || 0), 0),
        totalRecover: monthScores.reduce((sum, d) => sum + (d.scores?.recoverScore || 0), 0),
      }
    : null;

  return (
    <SafeAreaView className="flex-1 bg-[#F2F2F7] dark:bg-black" edges={['top']}>
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 100 }}>
        <Animated.View
          entering={FadeIn.duration(300)}
          className="px-4 pt-1 pb-2 bg-[#F2F2F7] dark:bg-black"
        >
          <Text className="text-[28px] font-bold text-black dark:text-white">History</Text>
          <Text className="text-[13px] text-[#8E8E93]">
            Your past performance
          </Text>
        </Animated.View>

        <Animated.View
          entering={FadeInDown.delay(100).springify()}
          className="px-4 mb-2"
        >
          <Card>
            <View className="flex-row items-center justify-between">
              <TouchableOpacity
                onPress={goToPreviousMonth}
                className="w-10 h-10 items-center justify-center rounded-lg bg-surface dark:bg-[#2C2C2E]"
              >
                <Ionicons name="chevron-back" size={20} color="#007AFF" />
              </TouchableOpacity>
              <Text className="text-[17px] font-semibold text-black dark:text-white">
                {format(currentMonth, 'MMMM yyyy')}
              </Text>
              <TouchableOpacity
                onPress={goToNextMonth}
                className="w-10 h-10 items-center justify-center rounded-lg bg-surface dark:bg-[#2C2C2E]"
              >
                <Ionicons name="chevron-forward" size={20} color="#007AFF" />
              </TouchableOpacity>
            </View>
          </Card>
        </Animated.View>

        <Animated.View
          entering={FadeInDown.delay(200).springify()}
          className="px-4 mb-2"
        >
          <Card>
            <Text className="text-[15px] font-semibold text-black dark:text-white mb-2">
              Activity Calendar
            </Text>


            <View className="flex-row justify-around mb-2">
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, i) => (
                <View key={i} className="w-10 items-center">
                  <Text className="text-[11px] font-medium text-[#8E8E93]">
                    {day}
                  </Text>
                </View>
              ))}
            </View>

            <View className="gap-1">
              {weeks.map((week, weekIndex) => (
                <View key={weekIndex} className="flex-row justify-around">
                  {week.map((dayData, dayIndex) => {
                    const isCurrentMonth = isSameMonth(dayData.date, currentMonth);
                    const isSelected = selectedDay && isSameDay(dayData.date, selectedDay);
                    const hasData = dayData.scores !== null;

                    return (
                      <TouchableOpacity
                        key={dayIndex}
                        onPress={() => handleDayPress(dayData)}
                        className={`w-10 h-10 items-center justify-center rounded-lg ${
                          isSelected
                            ? 'border-2 border-primary'
                            : ''
                        } ${
                          isCurrentMonth ? getHeatmapColor(dayData.scores) : 'bg-transparent'
                        }`}
                        disabled={!hasData || !isCurrentMonth}
                      >
                        <Text
                          className={`text-[13px] ${
                            isCurrentMonth
                              ? hasData
                                ? 'text-white font-semibold'
                                : 'text-[#8E8E93]'
                              : 'text-[#C7C7CC] dark:text-[#48484A]'
                          }`}
                        >
                          {format(dayData.date, 'd')}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </View>

            <View className="flex-row items-center justify-center mt-4 pt-4 border-t border-borderLight dark:border-[#38383A]">
              <Text className="text-[11px] text-[#8E8E93] mr-2">Less</Text>
              <View className="w-4 h-4 bg-[#E5E5EA] dark:bg-[#3A3A3C] rounded mr-1" />
              <View className="w-4 h-4 bg-warning/40 rounded mr-1" />
              <View className="w-4 h-4 bg-warning/70 rounded mr-1" />
              <View className="w-4 h-4 bg-success/80 rounded mr-1" />
              <View className="w-4 h-4 bg-success rounded mr-2" />
              <Text className="text-[11px] text-[#8E8E93]">More</Text>
            </View>
          </Card>
        </Animated.View>

        {monthStats && (
          <Animated.View
            entering={FadeInDown.delay(300).springify()}
            className="px-4 mb-2"
          >
            <Card>
              <Text className="text-[15px] font-semibold text-black dark:text-white mb-2">
                Month Summary
              </Text>

              <View className="flex-row flex-wrap">
                <View className="w-1/2 mb-2">
                  <Text className="text-[11px] text-[#8E8E93]">
                    Active Days
                  </Text>
                  <Text className="text-[22px] font-bold text-black dark:text-white">
                    {monthStats.totalDays}
                  </Text>
                </View>

                <View className="w-1/2 mb-2">
                  <Text className="text-[11px] text-[#8E8E93]">
                    Avg Score
                  </Text>
                  <Text className="text-[22px] font-bold text-black dark:text-white">
                    {monthStats.avgScore}
                  </Text>
                </View>

                <View className="w-1/2">
                  <Text className="text-[11px] text-[#8E8E93]">
                    Best Score
                  </Text>
                  <Text className="text-[22px] font-bold text-success">
                    {monthStats.bestScore}
                  </Text>
                </View>

                <View className="w-1/2">
                  <Text className="text-[11px] text-[#8E8E93]">
                    Total Points
                  </Text>
                  <Text className="text-[22px] font-bold text-black dark:text-white">
                    {monthStats.avgScore * monthStats.totalDays}
                  </Text>
                </View>
              </View>
            </Card>
          </Animated.View>
        )}

        {selectedDay && selectedDayScores && (
          <Animated.View
            entering={FadeInDown.delay(400).springify()}
            className="px-4 mb-2"
          >
            <Card>
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-[15px] font-semibold text-black dark:text-white">
                  {format(selectedDay, 'EEEE, MMM d')}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setSelectedDay(null);
                    setSelectedDayScores(null);
                  }}
                  className="w-6 h-6 items-center justify-center rounded-full bg-surface dark:bg-[#2C2C2E]"
                >
                  <Ionicons name="close" size={14} color="#8E8E93" />
                </TouchableOpacity>
              </View>

              <View className="flex-row items-center justify-between py-2 border-b border-borderLight dark:border-[#38383A]">
                <Text className="text-[13px] text-[#8E8E93]">
                  Total Score
                </Text>
                <Text className="text-[22px] font-bold text-primary">
                  {selectedDayScores.totalScore}
                </Text>
              </View>

              <View className="flex-row items-center justify-between py-2 border-b border-borderLight dark:border-[#38383A]">
                <View className="flex-row items-center">
                  <View className="w-2 h-2 rounded-full bg-move mr-2" />
                  <Text className="text-[13px] text-black dark:text-white">
                    Move
                  </Text>
                </View>
                <Text className="text-[15px] font-semibold text-move">
                  {selectedDayScores.moveScore}
                </Text>
              </View>

              <View className="flex-row items-center justify-between py-2 border-b border-borderLight dark:border-[#38383A]">
                <View className="flex-row items-center">
                  <View className="w-2 h-2 rounded-full bg-train mr-2" />
                  <Text className="text-[13px] text-black dark:text-white">
                    Train
                  </Text>
                </View>
                <Text className="text-[15px] font-semibold text-train">
                  {selectedDayScores.trainScore}
                </Text>
              </View>

              <View className="flex-row items-center justify-between py-2">
                <View className="flex-row items-center">
                  <View className="w-2 h-2 rounded-full bg-recover mr-2" />
                  <Text className="text-[13px] text-black dark:text-white">
                    Recover
                  </Text>
                </View>
                <Text className="text-[15px] font-semibold text-recover">
                  {selectedDayScores.recoverScore}
                </Text>
              </View>

              {selectedDayScores.vitalsBonus > 0 && (
                <View className="mt-2 bg-success/10 p-2 rounded-lg">
                  <Text className="text-[11px] font-medium text-success text-center">
                    +{selectedDayScores.vitalsBonus} Vitals Bonus
                  </Text>
                </View>
              )}
            </Card>
          </Animated.View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
