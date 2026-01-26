import React, { useState, useEffect } from 'react';
import { View, Text, Pressable } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Card } from '@/components/ui/Card';
import { useMorningBriefing } from '@/lib/llm';
import * as Haptics from 'expo-haptics';

interface MorningBriefingCardProps {
  onGenerated?: () => void;
}

export function MorningBriefingCard({ onGenerated }: MorningBriefingCardProps) {
  const { generateBriefing, isGenerating, error } = useMorningBriefing();
  const [briefing, setBriefing] = useState<string | null>(null);
  const [streakDays, setStreakDays] = useState(0);
  const [dayOfWeek, setDayOfWeek] = useState('');
  const [isExpanded, setIsExpanded] = useState(true);
  const [localError, setLocalError] = useState<string | null>(null);

  const pulseAnim = useSharedValue(1);
  const shimmerAnim = useSharedValue(0);

  useEffect(() => {
    if (isGenerating) {
      pulseAnim.value = withRepeat(
        withSequence(
          withTiming(1.05, { duration: 600, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 600, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      );
      shimmerAnim.value = withRepeat(
        withTiming(1, { duration: 1500, easing: Easing.linear }),
        -1,
        false
      );
    } else {
      pulseAnim.value = withSpring(1);
    }
  }, [isGenerating]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseAnim.value }],
  }));

  const handleGenerate = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setLocalError(null);
      const result = await generateBriefing();
      setBriefing(result.briefing);
      setStreakDays(result.streakDays);
      setDayOfWeek(result.dayOfWeek);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onGenerated?.();
    } catch (err) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setLocalError(err instanceof Error ? err.message : 'Failed to generate briefing');
    }
  };

  const toggleExpand = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsExpanded(!isExpanded);
  };

  if (localError && !isGenerating) {
    return (
      <Card onPress={handleGenerate}>
        <View className="flex-row items-center">
          <View className="w-10 h-10 rounded-full bg-move/15 items-center justify-center">
            <Ionicons name="alert-circle" size={22} color="#FF3B30" />
          </View>
          <View className="flex-1 ml-3">
            <Text className="text-[15px] font-semibold text-black dark:text-white">
              Something went wrong
            </Text>
            <Text className="text-[12px] text-[#8E8E93]" numberOfLines={1}>
              {localError}
            </Text>
          </View>
          <Ionicons name="refresh" size={18} color="#007AFF" />
        </View>
      </Card>
    );
  }

  if (!briefing && !isGenerating) {
    return (
      <Card onPress={handleGenerate}>
        <View className="flex-row items-center">
          <Animated.View
            style={pulseStyle}
            className="w-10 h-10 rounded-full bg-warning/15 items-center justify-center"
          >
            <Ionicons name="sunny" size={22} color="#FF9500" />
          </Animated.View>
          <View className="flex-1 ml-3">
            <Text className="text-[15px] font-semibold text-black dark:text-white">
              Good Morning!
            </Text>
            <Text className="text-[12px] text-[#8E8E93]">
              Tap to get your personalized daily briefing
            </Text>
          </View>
          <Ionicons name="sparkles" size={18} color="#FF9500" />
        </View>
      </Card>
    );
  }

  if (isGenerating) {
    return (
      <Card>
        <View className="flex-row items-center">
          <Animated.View
            style={pulseStyle}
            className="w-10 h-10 rounded-full bg-warning/15 items-center justify-center"
          >
            <Ionicons name="sunny" size={22} color="#FF9500" />
          </Animated.View>
          <View className="flex-1 ml-3">
            <Text className="text-[15px] font-semibold text-black dark:text-white">
              Preparing your briefing...
            </Text>
            <View className="flex-row items-center mt-1">
              <View className="h-1.5 flex-1 bg-[#E5E5EA] dark:bg-[#38383A] rounded-full overflow-hidden">
                <Animated.View
                  entering={FadeIn}
                  className="h-full w-1/2 bg-warning rounded-full"
                />
              </View>
            </View>
          </View>
        </View>
      </Card>
    );
  }

  return (
    <Animated.View entering={FadeInDown.springify()}>
      <Card>
        <Pressable onPress={toggleExpand}>
          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-row items-center">
              <View className="w-8 h-8 rounded-full bg-warning/15 items-center justify-center mr-2">
                <Ionicons name="sunny" size={18} color="#FF9500" />
              </View>
              <View>
                <Text className="text-[15px] font-semibold text-black dark:text-white">
                  {dayOfWeek} Briefing
                </Text>
                {streakDays > 0 && (
                  <View className="flex-row items-center">
                    <Ionicons name="flame" size={12} color="#FF3B30" />
                    <Text className="text-[11px] text-move ml-0.5">
                      {streakDays} day streak
                    </Text>
                  </View>
                )}
              </View>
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

        {isExpanded && (
          <Animated.View entering={FadeIn.duration(200)}>
            <Text className="text-[13px] text-[#3C3C43] dark:text-[#EBEBF5] leading-5">
              {briefing}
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
