import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { HealthCoachChat, WeeklyInsightsCard, CoachingTipCard } from '@/components/ai';
import { Card } from '@/components/ui/Card';
import { SportyScreenHeader } from '@/components/layout/SportyScreenHeader';
import { useDuels } from '@/lib/duels/useDuels';
import * as Haptics from 'expo-haptics';

type TabType = 'chat' | 'insights';

export default function CoachScreen() {
  const [activeTab, setActiveTab] = useState<TabType>('chat');
  const { activeDuel } = useDuels();
  const colorScheme = useColorScheme();
  const accentColor = colorScheme === 'dark' ? '#d6fe51' : '#16a34a';

  const handleTabChange = (tab: TabType) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setActiveTab(tab);
  };

  return (
    <SafeAreaView className="flex-1 bg-black" edges={['top']}>
      <SportyScreenHeader
        title="AI Coach"
        subtitle="Your personal health assistant"
      />

      <Animated.View
        entering={FadeInDown.delay(100).springify()}
        className="px-4 mb-3"
      >
        <View className="flex-row bg-white/10 rounded-2xl p-1.5">
          <Pressable
            onPress={() => handleTabChange('chat')}
            className={`flex-1 flex-row items-center justify-center py-2.5 rounded-xl ${
              activeTab === 'chat' ? 'bg-primary-dark/20' : ''
            }`}
          >
            <Ionicons
              name="chatbubbles"
              size={16}
              color={activeTab === 'chat' ? accentColor : 'rgba(255,255,255,0.5)'}
            />
            <Text
              className={`text-[13px] font-medium ml-1.5 ${
                activeTab === 'chat' ? 'text-primary-dark' : 'text-white/50'
              }`}
            >
              Chat
            </Text>
          </Pressable>
          <Pressable
            onPress={() => handleTabChange('insights')}
            className={`flex-1 flex-row items-center justify-center py-2.5 rounded-xl ${
              activeTab === 'insights' ? 'bg-primary-dark/20' : ''
            }`}
          >
            <Ionicons
              name="analytics"
              size={16}
              color={activeTab === 'insights' ? accentColor : 'rgba(255,255,255,0.5)'}
            />
            <Text
              className={`text-[13px] font-medium ml-1.5 ${
                activeTab === 'insights' ? 'text-primary-dark' : 'text-white/50'
              }`}
            >
              Insights
            </Text>
          </Pressable>
        </View>
      </Animated.View>

      {activeTab === 'chat' ? (
        <Animated.View
          entering={FadeInUp.springify()}
          className="flex-1 px-4"
          key="chat"
        >
          <HealthCoachChat fillContainer />
        </Animated.View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
          key="insights"
        >
          <Animated.View entering={FadeInUp.springify()} className="px-4">
            <WeeklyInsightsCard duelId={activeDuel?.id} />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(150).springify()} className="px-4 mt-3">
            <Text className="text-[13px] font-semibold text-white mb-2">
              Personalized Tips
            </Text>
            <CoachingTipCard category="move" />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(250).springify()} className="px-4 mt-2">
            <CoachingTipCard category="train" />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(350).springify()} className="px-4 mt-2">
            <CoachingTipCard category="recover" />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(450).springify()} className="px-4 mt-4">
            <Card variant="inset">
              <View className="flex-row items-center">
                <View className="w-10 h-10 rounded-full bg-primary-dark/20 items-center justify-center mr-3">
                  <Ionicons name="sparkles" size={20} color={accentColor} />
                </View>
                <View className="flex-1">
                  <Text className="text-[13px] font-medium text-white">
                    Powered by Claude AI
                  </Text>
                  <Text className="text-[11px] text-white/50">
                    Personalized insights based on your health data
                  </Text>
                </View>
              </View>
            </Card>
          </Animated.View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
