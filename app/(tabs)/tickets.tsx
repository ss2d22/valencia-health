import React, { useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, Alert, Platform, TextInput, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { SportyScreenHeader } from '@/components/layout/SportyScreenHeader';
import { TicketHistory } from '@/components/tickets';
import { useTickets } from '@/lib/tickets';
import type { TicketWithDuel } from '@/types/health';

export default function TicketsScreen() {
  const {
    tickets,
    stats,
    isLoading,
    isRedeeming,
    availableForCurrentDuel,
    opponent,
    activeDuel,
    redeemTicket,
  } = useTickets();

  const [noteInput, setNoteInput] = useState('');
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<TicketWithDuel | null>(null);

  const handleUseTicket = (ticket: TicketWithDuel) => {
    const opponentName = ticket.opponentName || opponent?.displayName || 'your opponent';
    const awardType = ticket.awardedFor === 'daily_win' ? 'winning a daily duel' :
                      ticket.awardedFor === 'weekly_win' ? 'winning the week' : 'a streak bonus';

    Alert.alert(
      'Use Ticket',
      `Request a reward from ${opponentName}?\n\nThis ticket was earned for ${awardType}.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Use Ticket',
          onPress: () => {
            if (Platform.OS === 'ios') {
              Alert.prompt(
                'Add a Note (Optional)',
                'What would you like to request?',
                [
                  { text: 'Skip', onPress: () => confirmRedeem(ticket, null) },
                  { text: 'Add Note', onPress: (note?: string) => confirmRedeem(ticket, note || null) },
                ],
                'plain-text',
                '',
                'default'
              );
            } else {
              setSelectedTicket(ticket);
              setNoteInput('');
              setShowNoteInput(true);
            }
          },
        },
      ]
    );
  };

  const confirmRedeem = async (ticket: TicketWithDuel, note: string | null) => {
    try {
      await redeemTicket(ticket.id, note);
      Alert.alert(
        'Ticket Used!',
        `You've redeemed a ticket${note ? ` for: "${note}"` : ''}.\n\nYour duel partner has been notified!`
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to redeem ticket. Please try again.');
    }
  };

  const handleAndroidNoteSubmit = () => {
    if (selectedTicket) {
      confirmRedeem(selectedTicket, noteInput || null);
      setShowNoteInput(false);
      setSelectedTicket(null);
      setNoteInput('');
    }
  };

  const accentColor = useColorScheme() === 'dark' ? '#d6fe51' : '#16a34a';

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-black items-center justify-center">
        <ActivityIndicator size="large" color={accentColor} />
        <Text className="text-[15px] text-white/60 mt-4">Loading tickets...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-black" edges={['top']}>
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 100 }}>
        <SportyScreenHeader
          title="Tickets"
          subtitle="Earn tickets by winning duels"
        />

        {/* Opponent Context - Only when in active duel */}
        {activeDuel && opponent && (
          <Animated.View
            entering={FadeInDown.delay(100).springify()}
            className="px-4 mb-2"
          >
            <Card>
              <View className="flex-row items-center">
                <View className="w-8 h-8 rounded-full bg-primary-dark/20 items-center justify-center mr-2">
                  <Ionicons name="flash" size={16} color={accentColor} />
                </View>
                <View className="flex-1">
                  <Text className="text-[13px] font-medium text-white">
                    Dueling with {opponent.displayName}
                  </Text>
                  <Text className="text-[11px] text-white/50">
                    Use tickets to request rewards
                  </Text>
                </View>
              </View>
            </Card>
          </Animated.View>
        )}

        {/* No Duel State */}
        {!activeDuel && (
          <Animated.View
            entering={FadeInDown.delay(100).springify()}
            className="px-4 mb-2"
          >
            <Card>
              <View className="items-center py-3">
                <View className="w-12 h-12 rounded-full bg-white/10 items-center justify-center mb-2">
                  <Ionicons name="ticket-outline" size={24} color="rgba(255,255,255,0.5)" />
                </View>
                <Text className="text-[18px] font-bold text-white mb-1">
                  No Active Duel
                </Text>
                <Text className="text-[13px] text-white/50 text-center">
                  Start a duel with a friend to earn tickets!
                </Text>
              </View>
            </Card>
          </Animated.View>
        )}

        {/* Ticket Balance */}
        <Animated.View
          entering={FadeInDown.delay(200).springify()}
          className="px-4 mb-2"
        >
          <Card>
            <View className="items-center py-2">
              <Text className="text-[11px] font-medium text-[#8E8E93] mb-1">
                {activeDuel ? 'Available Tickets' : 'Total Tickets'}
              </Text>
              <Text className="text-[48px] font-bold text-primary-dark">
                {activeDuel ? availableForCurrentDuel.length : stats.availableTickets}
              </Text>
              {stats.redeemedTickets > 0 && (
                <Text className="text-[11px] text-white/50">
                  {stats.redeemedTickets} redeemed lifetime
                </Text>
              )}
              {activeDuel && availableForCurrentDuel.length > 0 && (
                <View className="mt-3 w-full">
                  <Button
                    variant="filled"
                    title={isRedeeming ? 'Using...' : 'Use a Ticket'}
                    onPress={() => handleUseTicket(availableForCurrentDuel[0])}
                    disabled={isRedeeming}
                    fullWidth
                  />
                </View>
              )}
            </View>
          </Card>
        </Animated.View>

        {/* Android Note Input Modal */}
        {showNoteInput && Platform.OS === 'android' && (
          <Animated.View
            entering={FadeInDown.springify()}
            className="px-4 mb-2"
          >
            <Card>
                <Text className="text-[15px] font-semibold text-white mb-1">
                Add a Note (Optional)
              </Text>
              <Text className="text-[11px] text-white/50 mb-2">
                What would you like to request?
              </Text>
              <TextInput
                className="bg-white/10 p-2 rounded-lg text-white mb-2 text-[13px]"
                placeholder="e.g., Cook dinner, Back massage..."
                placeholderTextColor="rgba(255,255,255,0.5)"
                value={noteInput}
                onChangeText={setNoteInput}
                autoFocus
              />
              <View className="flex-row gap-2">
                <View className="flex-1">
                  <Button
                    variant="gray"
                    title="Cancel"
                    onPress={() => {
                      setShowNoteInput(false);
                      setSelectedTicket(null);
                    }}
                    fullWidth
                    size="sm"
                  />
                </View>
                <View className="flex-1">
                  <Button
                    variant="filled"
                    title="Use Ticket"
                    onPress={handleAndroidNoteSubmit}
                    fullWidth
                    size="sm"
                  />
                </View>
              </View>
            </Card>
          </Animated.View>
        )}

        {/* Stats Summary - Only show if has tickets or in duel */}
        {(activeDuel || stats.totalTickets > 0) && (
          <Animated.View
            entering={FadeInDown.delay(300).springify()}
            className="px-4 mb-2"
          >
            <Card>
                <Text className="text-[15px] font-semibold text-white mb-2">
                Stats
              </Text>

              <View className="flex-row justify-around mb-2">
                <View className="items-center">
                  <Text className="text-[22px] font-bold text-success">
                    {stats.earnedThisWeek}
                  </Text>
                  <Text className="text-[10px] text-white/50">
                    This Week
                  </Text>
                </View>
                <View className="w-px h-10 bg-white/20" />
                <View className="items-center">
                  <Text className="text-[22px] font-bold text-primary">
                    {stats.earnedThisMonth}
                  </Text>
                  <Text className="text-[10px] text-white/50">
                    This Month
                  </Text>
                </View>
                <View className="w-px h-10 bg-white/20" />
                <View className="items-center">
                  <Text className="text-[22px] font-bold text-warning">
                    {stats.totalTickets}
                  </Text>
                  <Text className="text-[10px] text-white/50">
                    Lifetime
                  </Text>
                </View>
              </View>

              <View className="border-t border-white/10 pt-2">
                <View className="flex-row justify-around">
                  <View className="items-center">
                    <View className="w-6 h-6 rounded-full bg-amber-500/15 items-center justify-center mb-1">
                      <Ionicons name="trophy" size={12} color="#F59E0B" />
                    </View>
                    <Text className="text-[17px] font-bold text-amber-500">
                      {stats.dailyWins}
                    </Text>
                    <Text className="text-[9px] text-white/50">
                      Daily Wins
                    </Text>
                  </View>
                  <View className="items-center">
                    <View className="w-6 h-6 rounded-full bg-purple-500/15 items-center justify-center mb-1">
                      <Ionicons name="calendar" size={12} color="#A855F7" />
                    </View>
                    <Text className="text-[17px] font-bold text-purple-500">
                      {stats.weeklyWins}
                    </Text>
                    <Text className="text-[9px] text-white/50">
                      Weekly Wins
                    </Text>
                  </View>
                  <View className="items-center">
                    <View className="w-6 h-6 rounded-full bg-orange-500/15 items-center justify-center mb-1">
                      <Ionicons name="flame" size={12} color="#F97316" />
                    </View>
                    <Text className="text-[17px] font-bold text-orange-500">
                      {stats.streakBonuses}
                    </Text>
                    <Text className="text-[9px] text-white/50">
                      Streak Bonus
                    </Text>
                  </View>
                </View>
              </View>

              {activeDuel && (
                <View className="border-t border-white/10 pt-2 mt-2">
                  <Text className="text-[11px] font-medium text-white/50 mb-2 text-center">
                    Current Duel
                  </Text>
                  <View className="flex-row justify-around">
                    <View className="items-center">
                      <Text className="text-[17px] font-bold text-primary">
                        {stats.currentDuelTickets}
                      </Text>
                      <Text className="text-[9px] text-white/50">
                        Earned
                      </Text>
                    </View>
                    <View className="items-center">
                      <Text className="text-[17px] font-bold text-success">
                        {stats.currentDuelRedeemed}
                      </Text>
                      <Text className="text-[9px] text-white/50">
                        Used
                      </Text>
                    </View>
                  </View>
                </View>
              )}
            </Card>
          </Animated.View>
        )}

        {/* Ticket History */}
        {tickets.length > 0 && (
          <Animated.View
            entering={FadeInDown.delay(400).springify()}
            className="px-4 mb-2"
          >
            <Card>
                <Text className="text-[15px] font-semibold text-white mb-2">
                Ticket History
              </Text>
              <TicketHistory tickets={tickets} onUseTicket={handleUseTicket} />
            </Card>
          </Animated.View>
        )}

        {/* How to Earn */}
        <Animated.View
          entering={FadeInDown.delay(500).springify()}
          className="px-4 mb-2"
        >
          <Card>
                <Text className="text-[15px] font-semibold text-white mb-2">
              How to Earn Tickets
            </Text>

            <View className="gap-2">
              <View className="flex-row items-center">
                <View className="w-8 h-8 rounded-full bg-amber-500/15 items-center justify-center mr-2">
                  <Ionicons name="trophy" size={14} color="#F59E0B" />
                </View>
                <View className="flex-1">
                  <Text className="text-[13px] font-medium text-white">
                    Win Daily Duels
                  </Text>
                  <Text className="text-[11px] text-white/50">
                    Beat your opponent's daily score
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center">
                <View className="w-8 h-8 rounded-full bg-purple-500/15 items-center justify-center mr-2">
                  <Ionicons name="calendar" size={14} color="#A855F7" />
                </View>
                <View className="flex-1">
                  <Text className="text-[13px] font-medium text-white">
                    Win Weekly
                  </Text>
                  <Text className="text-[11px] text-white/50">
                    Most daily wins earns a bonus
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center">
                <View className="w-8 h-8 rounded-full bg-orange-500/15 items-center justify-center mr-2">
                  <Ionicons name="flame" size={14} color="#F97316" />
                </View>
                <View className="flex-1">
                  <Text className="text-[13px] font-medium text-white">
                    Win Streaks
                  </Text>
                  <Text className="text-[11px] text-white/50">
                    7 day streak earns a bonus
                  </Text>
                </View>
              </View>
            </View>

            <View className="bg-white/10 p-2 rounded-lg mt-2">
              <Text className="text-[10px] text-white/50 text-center">
                Tickets valid for 365 days
              </Text>
            </View>
          </Card>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}
