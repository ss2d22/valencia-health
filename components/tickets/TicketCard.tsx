import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { format, differenceInDays } from 'date-fns';
import type { TicketWithDuel } from '@/types/health';

interface TicketCardProps {
  ticket: TicketWithDuel;
  onUse?: (ticket: TicketWithDuel) => void;
  showOpponent?: boolean;
}

export function TicketCard({ ticket, onUse, showOpponent = false }: TicketCardProps) {
  const isRedeemed = !!ticket.redeemedAt;
  const isExpired = !isRedeemed && new Date(ticket.expiresAt) < new Date();
  const daysUntilExpiry = differenceInDays(new Date(ticket.expiresAt), new Date());
  const isExpiringSoon = !isRedeemed && !isExpired && daysUntilExpiry <= 30;

  const getTypeBadge = () => {
    switch (ticket.awardedFor) {
      case 'daily_win':
        return { text: 'Daily Win', bg: 'bg-amber-500/15', textColor: 'text-amber-600 dark:text-amber-400' };
      case 'weekly_win':
        return { text: 'Weekly Win', bg: 'bg-purple-500/15', textColor: 'text-purple-600 dark:text-purple-400' };
      case 'streak_bonus':
        return { text: 'Streak Bonus', bg: 'bg-orange-500/15', textColor: 'text-orange-600 dark:text-orange-400' };
      default:
        return { text: 'Ticket', bg: 'bg-[#8E8E93]/15', textColor: 'text-[#8E8E93]' };
    }
  };

  const badge = getTypeBadge();

  return (
    <View
      className={`p-4 rounded-2xl ${
        isRedeemed
          ? 'bg-surface dark:bg-[#2C2C2E]'
          : isExpired
          ? 'bg-danger/5 dark:bg-danger/10'
          : 'bg-white dark:bg-[#1C1C1E]'
      }`}
      style={{
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: isRedeemed || isExpired ? 0 : 0.05,
        shadowRadius: 3,
        elevation: isRedeemed || isExpired ? 0 : 2,
      }}
    >
      <View className="flex-row items-center justify-between mb-3">
        <View className={`px-3 py-1.5 rounded-full ${badge.bg}`}>
          <Text className={`text-[11px] font-semibold ${badge.textColor}`}>{badge.text}</Text>
        </View>

        {isExpiringSoon && !isRedeemed && (
          <View className="bg-warning/15 px-2 py-1 rounded-full">
            <Text className="text-[11px] font-medium text-warning">
              {daysUntilExpiry === 0 ? 'Expires today' : `${daysUntilExpiry}d left`}
            </Text>
          </View>
        )}
        {isExpired && (
          <View className="bg-danger/15 px-2 py-1 rounded-full">
            <Text className="text-[11px] font-medium text-danger">Expired</Text>
          </View>
        )}
        {isRedeemed && (
          <View className="bg-success/15 px-2 py-1 rounded-full">
            <Text className="text-[11px] font-medium text-success">Used</Text>
          </View>
        )}
      </View>

      <View className="flex-row items-center justify-between">
        <View className="flex-1">
          {showOpponent && (
            <Text className="text-[11px] text-[#8E8E93] mb-1">
              vs {ticket.opponentName}
            </Text>
          )}
          <Text
            className={`text-[13px] ${
              isRedeemed || isExpired
                ? 'text-[#C7C7CC] dark:text-[#48484A]'
                : 'text-[#8E8E93]'
            }`}
          >
            Earned {format(new Date(ticket.awardedAt), 'MMM d, yyyy')}
          </Text>
          {!isRedeemed && !isExpired && (
            <Text className="text-[11px] text-[#C7C7CC] dark:text-[#48484A] mt-0.5">
              Valid for 365 days • Expires {format(new Date(ticket.expiresAt), 'MMM d, yyyy')}
            </Text>
          )}
          {isRedeemed && ticket.redeemedAt && (
            <Text className="text-[11px] text-[#C7C7CC] dark:text-[#48484A] mt-1">
              Used {format(new Date(ticket.redeemedAt), 'MMM d, yyyy')}
            </Text>
          )}
          {isRedeemed && ticket.redemptionNote && (
            <Text
              className="text-[11px] text-[#8E8E93] mt-1 italic"
              numberOfLines={1}
            >
              "{ticket.redemptionNote}"
            </Text>
          )}
        </View>

        {!isRedeemed && !isExpired && onUse && (
          <TouchableOpacity
            onPress={() => onUse(ticket)}
            className="bg-primary dark:bg-primary-dark px-4 py-2.5 rounded-2xl ml-3"
          >
            <Text className="text-white font-semibold text-[13px]">Use</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}
