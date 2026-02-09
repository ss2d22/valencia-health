import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, KeyboardAvoidingView, Platform, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  FadeIn,
  FadeInUp,
  SlideInRight,
  SlideInLeft,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withRepeat,
  withSequence,
  withTiming,
  interpolate,
  Extrapolation,
  ZoomIn,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useHealthCoach, type ChatMessage } from '@/lib/llm';
import * as Haptics from 'expo-haptics';
import Markdown from 'react-native-markdown-display';

interface HealthCoachChatProps {
  maxHeight?: number;
  fillContainer?: boolean;
}

export function HealthCoachChat({ maxHeight = 400, fillContainer = false }: HealthCoachChatProps) {
  const { askQuestion, conversation, suggestedQuestions, clearConversation, isAsking } = useHealthCoach();
  const [inputText, setInputText] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);
  const scrollViewRef = useRef<ScrollView>(null);
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const accentColor = isDark ? '#d6fe51' : '#16a34a';
  const insets = useSafeAreaInsets();

  // Tab bar height + some padding for input area when in fillContainer mode
  const bottomPadding = fillContainer ? Math.max(insets.bottom + 60, 80) : 0;

  // Typing indicator animation
  const typingDot1 = useSharedValue(0);
  const typingDot2 = useSharedValue(0);
  const typingDot3 = useSharedValue(0);

  // Send button animation
  const sendButtonScale = useSharedValue(1);
  const sendButtonRotation = useSharedValue(0);

  // Pulse animation for thinking
  const pulseAnim = useSharedValue(1);

  useEffect(() => {
    if (isAsking) {
      // Typing dots animation
      typingDot1.value = withRepeat(
        withSequence(
          withTiming(-6, { duration: 400 }),
          withTiming(0, { duration: 400 })
        ),
        -1,
        true
      );
      typingDot2.value = withRepeat(
        withSequence(
          withTiming(0, { duration: 200 }),
          withTiming(-6, { duration: 400 }),
          withTiming(0, { duration: 400 })
        ),
        -1,
        true
      );
      typingDot3.value = withRepeat(
        withSequence(
          withTiming(0, { duration: 400 }),
          withTiming(-6, { duration: 400 }),
          withTiming(0, { duration: 400 })
        ),
        -1,
        true
      );

      // Pulse animation
      pulseAnim.value = withRepeat(
        withSequence(
          withTiming(1.05, { duration: 1000 }),
          withTiming(1, { duration: 1000 })
        ),
        -1,
        true
      );
    } else {
      pulseAnim.value = withTiming(1);
    }
  }, [isAsking]);

  const dot1Style = useAnimatedStyle(() => ({
    transform: [{ translateY: typingDot1.value }],
    opacity: interpolate(typingDot1.value, [-6, 0], [1, 0.5], Extrapolation.CLAMP),
  }));
  const dot2Style = useAnimatedStyle(() => ({
    transform: [{ translateY: typingDot2.value }],
    opacity: interpolate(typingDot2.value, [-6, 0], [1, 0.5], Extrapolation.CLAMP),
  }));
  const dot3Style = useAnimatedStyle(() => ({
    transform: [{ translateY: typingDot3.value }],
    opacity: interpolate(typingDot3.value, [-6, 0], [1, 0.5], Extrapolation.CLAMP),
  }));

  const sendButtonStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: sendButtonScale.value },
      { rotate: `${sendButtonRotation.value}deg` },
    ],
  }));

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseAnim.value }],
  }));

  useEffect(() => {
    if (conversation.length > 0 || isAsking) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 150);
    }
  }, [conversation, isAsking]);

  const handleSend = useCallback(async () => {
    if (!inputText.trim() || isAsking) return;

    const question = inputText.trim();
    setInputText('');
    setLocalError(null);
    setPendingMessage(question);

    // Animate send button
    sendButtonScale.value = withSequence(
      withSpring(0.8),
      withSpring(1.2),
      withSpring(1)
    );
    sendButtonRotation.value = withSequence(
      withTiming(360, { duration: 300 }),
      withTiming(0, { duration: 0 })
    );

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      await askQuestion(question);
      setPendingMessage(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      setPendingMessage(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setLocalError(err instanceof Error ? err.message : 'Failed to send message');
    }
  }, [inputText, isAsking, askQuestion]);

  const handleSuggestion = useCallback((question: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setInputText(question);
  }, []);

  // Markdown styles
  const markdownStyles = {
    body: {
      color: isDark ? '#FFFFFF' : '#000000',
      fontSize: 15,
      lineHeight: 22,
    },
    heading1: {
      color: isDark ? '#FFFFFF' : '#000000',
      fontSize: 20,
      fontWeight: '700' as const,
      marginTop: 8,
      marginBottom: 4,
    },
    heading2: {
      color: isDark ? '#FFFFFF' : '#000000',
      fontSize: 18,
      fontWeight: '600' as const,
      marginTop: 6,
      marginBottom: 4,
    },
    heading3: {
      color: isDark ? '#FFFFFF' : '#000000',
      fontSize: 16,
      fontWeight: '600' as const,
      marginTop: 4,
      marginBottom: 2,
    },
    paragraph: {
      marginTop: 0,
      marginBottom: 8,
    },
    listItem: {
      marginBottom: 4,
    },
    listItemBullet: {
      color: accentColor,
      fontSize: 15,
    },
    listItemNumber: {
      color: accentColor,
      fontSize: 15,
      fontWeight: '600' as const,
    },
    strong: {
      fontWeight: '700' as const,
      color: isDark ? '#FFFFFF' : '#000000',
    },
    em: {
      fontStyle: 'italic' as const,
    },
    blockquote: {
      backgroundColor: isDark ? '#2C2C2E' : '#F2F2F7',
      borderLeftColor: accentColor,
      borderLeftWidth: 3,
      paddingLeft: 12,
      paddingVertical: 8,
      marginVertical: 8,
      borderRadius: 4,
    },
    code_inline: {
      backgroundColor: isDark ? '#2C2C2E' : '#F2F2F7',
      color: '#FF9500',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 4,
      fontSize: 13,
      fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    },
    code_block: {
      backgroundColor: isDark ? '#2C2C2E' : '#F2F2F7',
      padding: 12,
      borderRadius: 8,
      marginVertical: 8,
      fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
      fontSize: 13,
    },
    fence: {
      backgroundColor: isDark ? '#2C2C2E' : '#F2F2F7',
      padding: 12,
      borderRadius: 8,
      marginVertical: 8,
      fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
      fontSize: 13,
    },
    link: {
      color: accentColor,
      textDecorationLine: 'underline' as const,
    },
    hr: {
      backgroundColor: isDark ? '#38383A' : '#E5E5EA',
      height: 1,
      marginVertical: 12,
    },
  };

  const MessageBubble = ({ message }: { message: ChatMessage }) => {
    const isUser = message.role === 'user';

    return (
      <Animated.View
        entering={isUser
          ? SlideInRight.springify().damping(15).stiffness(100)
          : SlideInLeft.springify().damping(15).stiffness(100).delay(100)
        }
        className={`mb-3 max-w-[88%] ${isUser ? 'self-end' : 'self-start'}`}
      >
        {!isUser && (
          <View className="flex-row items-center mb-1 ml-1">
            <View className="w-6 h-6 rounded-xl bg-primary/20 dark:bg-primary-dark/25 items-center justify-center mr-1.5">
              <Ionicons name="sparkles" size={10} color={accentColor} />
            </View>
            <Text className="text-[11px] text-[#8E8E93] font-medium">AI Coach</Text>
          </View>
        )}
        <View
            className={`px-4 py-3 rounded-2xl ${
            isUser
              ? 'bg-primary dark:bg-primary-dark rounded-br-md'
              : 'bg-[#E5E5EA] dark:bg-[#262626] rounded-bl-md'
          }`}
          style={!isUser ? {
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.05,
            shadowRadius: 2,
          } : undefined}
        >
          {isUser ? (
            <Text className="text-[15px] text-white leading-[22px]">
              {message.content}
            </Text>
          ) : (
            <Markdown style={markdownStyles}>
              {message.content}
            </Markdown>
          )}
        </View>
      </Animated.View>
    );
  };

  const containerStyle = fillContainer
    ? { flex: 1 }
    : { maxHeight };

  const scrollStyle = fillContainer
    ? { flex: 1 }
    : { maxHeight: maxHeight - 120 };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1"
      keyboardVerticalOffset={Platform.OS === 'ios' ? 190 : 20}
    >
      <View className="bg-white dark:bg-[#141414] rounded-2xl overflow-hidden flex-1" style={containerStyle}>
        {/* Header */}
        <View className="flex-row items-center justify-between px-4 py-3 border-b border-borderLight dark:border-[#333333]">
          <View className="flex-row items-center">
            <Animated.View
              style={pulseStyle}
              className="w-9 h-9 rounded-full bg-gradient-to-br from-primary/20 to-primary/10 items-center justify-center mr-2.5"
            >
              <Ionicons name="chatbubbles" size={18} color={accentColor} />
            </Animated.View>
            <View>
              <Text className="text-[16px] font-semibold text-black dark:text-white">
                Health Coach
              </Text>
              <View className="flex-row items-center">
                {isAsking ? (
                  <Animated.View entering={FadeIn} className="flex-row items-center">
                    <View className="w-1.5 h-1.5 rounded-full bg-success mr-1.5" />
                    <Text className="text-[11px] text-success font-medium">Thinking...</Text>
                  </Animated.View>
                ) : (
                  <Text className="text-[11px] text-[#8E8E93]">
                    Ask about your health data
                  </Text>
                )}
              </View>
            </View>
          </View>
          {conversation.length > 0 && (
            <Animated.View entering={ZoomIn}>
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  clearConversation();
                  setLocalError(null);
                }}
                className="flex-row items-center px-3 py-1.5 rounded-full bg-[#F2F2F7] dark:bg-[#2C2C2E] active:opacity-70"
              >
                <Ionicons name="trash-outline" size={14} color="#8E8E93" />
                <Text className="text-[12px] text-[#8E8E93] ml-1">Clear</Text>
              </Pressable>
            </Animated.View>
          )}
        </View>

        {/* Messages */}
        <ScrollView
          ref={scrollViewRef}
          className="flex-1 px-3 py-3"
          style={scrollStyle}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 12 }}
          keyboardShouldPersistTaps="handled"
        >
          {conversation.length === 0 && !pendingMessage ? (
            <Animated.View entering={FadeIn.delay(200)} className="py-6">
              <View className="items-center mb-6">
                <Animated.View
                  entering={ZoomIn.delay(300).springify()}
                  className="w-20 h-20 rounded-2xl bg-primary/10 dark:bg-primary-dark/15 items-center justify-center mb-3"
                >
                  <Ionicons name="fitness" size={32} color={accentColor} />
                </Animated.View>
                <Text className="text-[15px] font-medium text-black dark:text-white mb-1">
                  How can I help you today?
                </Text>
                <Text className="text-[13px] text-[#8E8E93] text-center px-4">
                  Ask me anything about your health metrics, trends, or get personalized tips
                </Text>
              </View>
              <View className="flex-row flex-wrap justify-center px-2">
                {suggestedQuestions.slice(0, 4).map((q, i) => (
                  <Animated.View
                    key={i}
                    entering={FadeInUp.delay(400 + i * 80).springify()}
                  >
                    <Pressable
                      onPress={() => handleSuggestion(q)}
                      className="bg-[#F2F2F7] dark:bg-[#2C2C2E] px-4 py-2.5 rounded-full m-1 active:scale-95 border border-transparent active:border-primary/30"
                      style={{
                        shadowColor: '#000',
                        shadowOffset: { width: 0, height: 1 },
                        shadowOpacity: 0.05,
                        shadowRadius: 2,
                      }}
                    >
                      <Text className="text-[13px] text-primary font-medium">{q}</Text>
                    </Pressable>
                  </Animated.View>
                ))}
              </View>
            </Animated.View>
          ) : (
            <>
              {conversation.map((msg, i) => (
                <MessageBubble key={`msg-${i}`} message={msg} />
              ))}

              {/* Pending user message while waiting */}
              {pendingMessage && (
                <Animated.View
                  entering={SlideInRight.springify()}
                  className="mb-3 max-w-[88%] self-end"
                >
                  <View className="px-4 py-3 rounded-2xl rounded-br-md bg-primary dark:bg-primary-dark">
                    <Text className="text-[15px] text-white leading-[22px]">
                      {pendingMessage}
                    </Text>
                  </View>
                </Animated.View>
              )}

              {/* Typing indicator */}
              {isAsking && (
                <Animated.View
                  entering={FadeInUp.springify()}
                  className="self-start mb-3"
                >
                  <View className="flex-row items-center mb-1 ml-1">
                    <View className="w-6 h-6 rounded-xl bg-primary/20 dark:bg-primary-dark/25 items-center justify-center mr-1.5">
                      <Ionicons name="sparkles" size={10} color={accentColor} />
                    </View>
                    <Text className="text-[11px] text-[#8E8E93] font-medium">AI Coach</Text>
                  </View>
                  <View className="flex-row items-center bg-[#E5E5EA] dark:bg-[#2C2C2E] px-5 py-4 rounded-2xl rounded-bl-md">
                    <Animated.View style={dot1Style} className="w-2.5 h-2.5 rounded-full bg-primary mx-1" />
                    <Animated.View style={dot2Style} className="w-2.5 h-2.5 rounded-full bg-primary mx-1" />
                    <Animated.View style={dot3Style} className="w-2.5 h-2.5 rounded-full bg-primary mx-1" />
                  </View>
                </Animated.View>
              )}

              {/* Error message */}
              {localError && !isAsking && (
                <Animated.View entering={FadeInUp.springify()} className="self-start mb-3">
                  <View className="flex-row items-center bg-danger/10 px-4 py-3 rounded-2xl rounded-bl-md">
                    <Ionicons name="alert-circle" size={16} color="#FF3B30" />
                    <Text className="text-[13px] text-danger ml-2 flex-1">{localError}</Text>
                    <Pressable
                      onPress={() => setLocalError(null)}
                      className="ml-2 p-1"
                    >
                      <Ionicons name="close-circle" size={18} color="#FF3B30" />
                    </Pressable>
                  </View>
                </Animated.View>
              )}
            </>
          )}
        </ScrollView>

        {/* Input area */}
        <View
          className="flex-row items-center px-3 py-2.5 border-t border-borderLight dark:border-[#38383A] bg-white dark:bg-[#1C1C1E]"
          style={{ paddingBottom: bottomPadding }}
        >
          <View className="flex-1 flex-row items-center bg-[#F2F2F7] dark:bg-[#2C2C2E] rounded-full px-4 mr-2">
            <TextInput
              value={inputText}
              onChangeText={setInputText}
              placeholder="Ask a question..."
              placeholderTextColor="#8E8E93"
              className="flex-1 py-2.5 text-[15px] text-black dark:text-white"
              maxLength={500}
              returnKeyType="send"
              onSubmitEditing={handleSend}
              editable={!isAsking}
              multiline
              style={{ maxHeight: 100 }}
            />
            {inputText.length > 0 && (
              <Animated.View entering={FadeIn}>
                <Pressable
                  onPress={() => setInputText('')}
                  className="p-1 ml-1"
                >
                  <Ionicons name="close-circle" size={18} color="#8E8E93" />
                </Pressable>
              </Animated.View>
            )}
          </View>
          <Animated.View style={sendButtonStyle}>
            <Pressable
              onPress={handleSend}
              disabled={!inputText.trim() || isAsking}
              className={`w-10 h-10 rounded-full items-center justify-center ${
                inputText.trim() && !isAsking
                  ? 'bg-primary dark:bg-primary-dark'
                  : 'bg-[#E5E5EA] dark:bg-[#262626]'
              }`}
              style={inputText.trim() && !isAsking ? {
                shadowColor: accentColor,
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.3,
                shadowRadius: 4,
              } : undefined}
            >
              <Ionicons
                name={isAsking ? 'hourglass' : 'arrow-up'}
                size={22}
                color={inputText.trim() && !isAsking ? '#FFFFFF' : '#8E8E93'}
              />
            </Pressable>
          </Animated.View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
