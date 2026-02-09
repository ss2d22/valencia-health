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
  move: { icon: 'walk', color: '#ef4444', bgColor: 'bg-move/15', label: 'Move' },
  train: { icon: 'barbell', color: '#16a34a', bgColor: 'bg-train/15', label: 'Train' },
  recover: { icon: 'moon', color: '#0ea5e9', bgColor: 'bg-recover/15', label: 'Recover' },
  general: { icon: 'fitness', color: '#0d9488', bgColor: 'bg-secondary/15', label: 'Wellness' },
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
          <View className="w-11 h-11 rounded-2xl bg-move/15 items-center justify-center">
            <Ionicons name="alert-circle" size={20} color="#ef4444" />
          </View>
          <View className="flex-1 ml-3">
            <Text className="text-[15px] font-semibold text-white">
              Something went wrong
            </Text>
            <Text className="text-[12px] text-white/50" numberOfLines={1}>
              {localError}
            </Text>
          </View>
          <Ionicons name="refresh" size={18} color="#d6fe51" />
        </View>
      </Card>
    );
  }

  if (!tip && !isGenerating) {
    return (
      <Card onPress={handleGenerate}>
        <View className="flex-row items-center">
            <View className={`w-11 h-11 rounded-2xl ${categoryConfig[category || 'general'].bgColor} items-center justify-center`}>
            <Ionicons
              name={categoryConfig[category || 'general'].icon as any}
              size={20}
              color={categoryConfig[category || 'general'].color}
            />
          </View>
          <View className="flex-1 ml-3">
            <Text className="text-[15px] font-semibold text-white">
              Get a Coaching Tip
            </Text>
            <Text className="text-[12px] text-white/50">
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
          <View className="w-11 h-11 rounded-2xl bg-white/15 items-center justify-center">
            <Animated.View
              entering={FadeIn}
              style={{
                width: 20,
                height: 20,
                borderRadius: 10,
                borderWidth: 2,
                borderColor: '#d6fe51',
                borderTopColor: 'transparent',
              }}
            />
          </View>
          <View className="flex-1 ml-3">
            <Text className="text-[15px] font-semibold text-white">
              Analyzing your data...
            </Text>
            <Text className="text-[12px] text-white/50">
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
            <View className={`w-9 h-9 rounded-2xl ${config.bgColor} items-center justify-center mr-2`}>
              <Ionicons name={config.icon as any} size={16} color={config.color} />
            </View>
            <View>
              <Text className="text-[15px] font-semibold text-white">
                {config.label} Tip
              </Text>
              {wasAutoSelected && (
                <Text className="text-[10px] text-white/50">
                  Focus area detected
                </Text>
              )}
            </View>
          </View>
          <Text className="text-[10px] text-white/50 uppercase">AI</Text>
        </View>

        <Text className="text-[13px] text-white/90 leading-5">
          {tip}
        </Text>

        <View className="flex-row items-center justify-between mt-3 pt-2 border-t border-white/10">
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
            className="flex-row items-center px-2 py-1 rounded-lg active:bg-white/10"
          >
            <Ionicons name="sparkles" size={14} color="#d6fe51" />
            <Text className="text-[12px] text-primary-dark ml-1">New tip</Text>
          </Pressable>
        </View>
      </Card>
    </Animated.View>
  );
}
