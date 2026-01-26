import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Card } from '@/components/ui/Card';
import { useWeeklyInsights, type WeeklyTrends } from '@/lib/llm';
import * as Haptics from 'expo-haptics';

interface WeeklyInsightsCardProps {
  duelId?: string;
}

const TrendIcon = ({ trend }: { trend: 'up' | 'down' | 'stable' }) => {
  const config = {
    up: { icon: 'trending-up', color: '#34C759' },
    down: { icon: 'trending-down', color: '#FF3B30' },
    stable: { icon: 'remove', color: '#8E8E93' },
  };
  return <Ionicons name={config[trend].icon as any} size={14} color={config[trend].color} />;
};

export function WeeklyInsightsCard({ duelId }: WeeklyInsightsCardProps) {
  const { getThisWeekInsights, isGenerating, error } = useWeeklyInsights();
  const [insights, setInsights] = useState<string | null>(null);
  const [trends, setTrends] = useState<WeeklyTrends | null>(null);
  const [isExpanded, setIsExpanded] = useState(true);

  const scaleAnim = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scaleAnim.value }],
  }));

  const handleGenerate = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      scaleAnim.value = withSequence(
        withTiming(0.95, { duration: 100 }),
        withSpring(1, { damping: 10 })
      );
      const result = await getThisWeekInsights(duelId);
      setInsights(result.insights);
      setTrends(result.trends);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  const toggleExpand = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsExpanded(!isExpanded);
  };

  if (!insights && !isGenerating) {
    return (
      <Animated.View style={animatedStyle}>
        <Card onPress={handleGenerate}>
          <View className="flex-row items-center">
            <View className="w-10 h-10 rounded-full bg-secondary/15 items-center justify-center">
              <Ionicons name="analytics" size={22} color="#5856D6" />
            </View>
            <View className="flex-1 ml-3">
              <Text className="text-[15px] font-semibold text-black dark:text-white">
                Weekly Insights
              </Text>
              <Text className="text-[12px] text-[#8E8E93]">
                Tap to analyze your 7-day trends
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#8E8E93" />
          </View>
        </Card>
      </Animated.View>
    );
  }

  if (isGenerating) {
    return (
      <Card>
        <View className="items-center py-4">
          <View className="w-12 h-12 rounded-full bg-secondary/15 items-center justify-center mb-3">
            <Ionicons name="analytics" size={24} color="#5856D6" />
          </View>
          <Text className="text-[15px] font-semibold text-black dark:text-white mb-1">
            Analyzing your week...
          </Text>
          <Text className="text-[12px] text-[#8E8E93] text-center">
            Looking at patterns and trends
          </Text>
          <View className="flex-row mt-3">
            {[0, 1, 2].map((i) => (
              <Animated.View
                key={i}
                entering={FadeIn.delay(i * 200)}
                className="w-2 h-2 rounded-full bg-secondary mx-1"
              />
            ))}
          </View>
        </View>
      </Card>
    );
  }

  return (
    <Animated.View entering={FadeInDown.springify()}>
      <Card>
        <Pressable onPress={toggleExpand}>
          <View className="flex-row items-center justify-between mb-3">
            <View className="flex-row items-center">
              <View className="w-8 h-8 rounded-full bg-secondary/15 items-center justify-center mr-2">
                <Ionicons name="analytics" size={18} color="#5856D6" />
              </View>
              <Text className="text-[15px] font-semibold text-black dark:text-white">
                Weekly Insights
              </Text>
            </View>
            <View className="flex-row items-center">
              <Text className="text-[10px] text-[#8E8E93] uppercase mr-2">AI</Text>
              <Ionicons
                name={isExpanded ? 'chevron-up' : 'chevron-down'}
                size={16}
                color="#8E8E93"
              />
            </View>
          </View>
        </Pressable>

        {isExpanded && trends && (
          <Animated.View entering={FadeIn.duration(200)}>
            <View className="flex-row justify-between mb-3 py-2 px-1 bg-[#F2F2F7] dark:bg-[#2C2C2E] rounded-lg">
              <View className="items-center flex-1">
                <View className="flex-row items-center">
                  <Text className="text-[13px] font-semibold text-black dark:text-white">
                    {trends.stepsAvg.toLocaleString()}
                  </Text>
                  <View className="ml-1">
                    <TrendIcon trend={trends.stepsTrend} />
                  </View>
                </View>
                <Text className="text-[10px] text-[#8E8E93]">Avg Steps</Text>
              </View>
              <View className="items-center flex-1">
                <View className="flex-row items-center">
                  <Text className="text-[13px] font-semibold text-black dark:text-white">
                    {Math.floor(trends.sleepAvg / 60)}h {trends.sleepAvg % 60}m
                  </Text>
                  <View className="ml-1">
                    <TrendIcon trend={trends.sleepTrend} />
                  </View>
                </View>
                <Text className="text-[10px] text-[#8E8E93]">Avg Sleep</Text>
              </View>
              <View className="items-center flex-1">
                <View className="flex-row items-center">
                  <Text className="text-[13px] font-semibold text-black dark:text-white">
                    {trends.scoreAvg}
                  </Text>
                  <View className="ml-1">
                    <TrendIcon trend={trends.scoreTrend} />
                  </View>
                </View>
                <Text className="text-[10px] text-[#8E8E93]">Avg Score</Text>
              </View>
            </View>

            <Text className="text-[13px] text-[#3C3C43] dark:text-[#EBEBF5] leading-5">
              {insights}
            </Text>

            <View className="flex-row items-center justify-end mt-3 pt-2 border-t border-borderLight dark:border-[#38383A]">
              <Pressable
                onPress={handleGenerate}
                className="flex-row items-center px-2 py-1 rounded-lg active:bg-[#E5E5EA] dark:active:bg-[#38383A]"
              >
                <Ionicons name="refresh" size={14} color="#007AFF" />
                <Text className="text-[12px] text-primary ml-1">Refresh</Text>
              </Pressable>
            </View>
          </Animated.View>
        )}
      </Card>
    </Animated.View>
  );
}
