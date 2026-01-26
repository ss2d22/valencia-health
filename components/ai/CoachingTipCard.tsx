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
import { useCoachingTip, type CoachingCategory } from '@/lib/llm';
import * as Haptics from 'expo-haptics';

interface CoachingTipCardProps {
  category?: CoachingCategory;
  autoLoad?: boolean;
}

const categoryConfig: Record<CoachingCategory, { icon: string; color: string; bgColor: string; label: string }> = {
  move: { icon: 'walk', color: '#FF3B30', bgColor: 'bg-move/15', label: 'Move' },
  train: { icon: 'barbell', color: '#34C759', bgColor: 'bg-train/15', label: 'Train' },
  recover: { icon: 'moon', color: '#007AFF', bgColor: 'bg-recover/15', label: 'Recover' },
  general: { icon: 'fitness', color: '#5856D6', bgColor: 'bg-secondary/15', label: 'Wellness' },
};

export function CoachingTipCard({ category, autoLoad = false }: CoachingTipCardProps) {
  const { generateTip, getSmartTip, isGenerating, error } = useCoachingTip();
  const [tip, setTip] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<CoachingCategory | null>(null);
  const [wasAutoSelected, setWasAutoSelected] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const bounceAnim = useSharedValue(0);

  useEffect(() => {
    if (autoLoad && !tip && !isGenerating) {
      handleGenerate();
    }
  }, [autoLoad]);

  useEffect(() => {
    if (tip) {
      bounceAnim.value = withSequence(
        withTiming(-5, { duration: 100 }),
        withSpring(0, { damping: 8, stiffness: 200 })
      );
    }
  }, [tip]);

  const bounceStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: bounceAnim.value }],
  }));

  const handleGenerate = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setLocalError(null);
      const result = category
        ? await generateTip(category)
        : await getSmartTip();
      setTip(result.tip);
      setActiveCategory(result.category);
      setWasAutoSelected(result.wasAutoSelected);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setLocalError(err instanceof Error ? err.message : 'Failed to generate tip');
    }
  };

  const config = activeCategory
    ? categoryConfig[activeCategory]
    : categoryConfig.general;

  if (localError && !isGenerating) {
    return (
      <Card onPress={handleGenerate}>
        <View className="flex-row items-center">
          <View className="w-10 h-10 rounded-full bg-move/15 items-center justify-center">
            <Ionicons name="alert-circle" size={20} color="#FF3B30" />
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

  if (!tip && !isGenerating) {
    return (
      <Card onPress={handleGenerate}>
        <View className="flex-row items-center">
          <View className={`w-10 h-10 rounded-full ${categoryConfig[category || 'general'].bgColor} items-center justify-center`}>
            <Ionicons
              name={categoryConfig[category || 'general'].icon as any}
              size={20}
              color={categoryConfig[category || 'general'].color}
            />
          </View>
          <View className="flex-1 ml-3">
            <Text className="text-[15px] font-semibold text-black dark:text-white">
              Get a Coaching Tip
            </Text>
            <Text className="text-[12px] text-[#8E8E93]">
              {category ? `Personalized ${categoryConfig[category].label.toLowerCase()} advice` : 'AI analyzes your weakest area'}
            </Text>
          </View>
          <Ionicons name="bulb" size={18} color="#FF9500" />
        </View>
      </Card>
    );
  }

  if (isGenerating) {
    return (
      <Card>
        <View className="flex-row items-center">
          <View className="w-10 h-10 rounded-full bg-[#E5E5EA] dark:bg-[#38383A] items-center justify-center">
            <Animated.View
              entering={FadeIn}
              style={{
                width: 20,
                height: 20,
                borderRadius: 10,
                borderWidth: 2,
                borderColor: '#007AFF',
                borderTopColor: 'transparent',
              }}
            />
          </View>
          <View className="flex-1 ml-3">
            <Text className="text-[15px] font-semibold text-black dark:text-white">
              Analyzing your data...
            </Text>
            <Text className="text-[12px] text-[#8E8E93]">
              Finding the best tip for you
            </Text>
          </View>
        </View>
      </Card>
    );
  }

  return (
    <Animated.View entering={FadeInDown.springify()} style={bounceStyle}>
      <Card>
        <View className="flex-row items-center justify-between mb-2">
          <View className="flex-row items-center">
            <View className={`w-8 h-8 rounded-full ${config.bgColor} items-center justify-center mr-2`}>
              <Ionicons name={config.icon as any} size={16} color={config.color} />
            </View>
            <View>
              <Text className="text-[15px] font-semibold text-black dark:text-white">
                {config.label} Tip
              </Text>
              {wasAutoSelected && (
                <Text className="text-[10px] text-[#8E8E93]">
                  Focus area detected
                </Text>
              )}
            </View>
          </View>
          <Text className="text-[10px] text-[#8E8E93] uppercase">AI</Text>
        </View>

        <Text className="text-[13px] text-[#3C3C43] dark:text-[#EBEBF5] leading-5">
          {tip}
        </Text>

        <View className="flex-row items-center justify-between mt-3 pt-2 border-t border-borderLight dark:border-[#38383A]">
          <View className="flex-row">
            {(['move', 'train', 'recover'] as CoachingCategory[]).map((cat) => (
              <Pressable
                key={cat}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  generateTip(cat).then((r) => {
                    setTip(r.tip);
                    setActiveCategory(r.category);
                    setWasAutoSelected(false);
                  });
                }}
                className={`w-7 h-7 rounded-full ${categoryConfig[cat].bgColor} items-center justify-center mr-1.5 ${
                  activeCategory === cat ? 'border-2' : ''
                }`}
                style={activeCategory === cat ? { borderColor: categoryConfig[cat].color } : undefined}
              >
                <Ionicons
                  name={categoryConfig[cat].icon as any}
                  size={14}
                  color={categoryConfig[cat].color}
                />
              </Pressable>
            ))}
          </View>

          <Pressable
            onPress={handleGenerate}
            className="flex-row items-center px-2 py-1 rounded-lg active:bg-[#E5E5EA] dark:active:bg-[#38383A]"
          >
            <Ionicons name="sparkles" size={14} color="#007AFF" />
            <Text className="text-[12px] text-primary ml-1">New tip</Text>
          </Pressable>
        </View>
      </Card>
    </Animated.View>
  );
}
