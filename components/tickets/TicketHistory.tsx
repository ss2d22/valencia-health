import React, { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { TicketCard } from './TicketCard';
import type { TicketWithDuel } from '@/types/health';

interface TicketHistoryProps {
  tickets: TicketWithDuel[];
  onUseTicket?: (ticket: TicketWithDuel) => void;
}

export function TicketHistory({ tickets, onUseTicket }: TicketHistoryProps) {
  const [viewMode, setViewMode] = useState<'available' | 'redeemed'>('available');

  const now = new Date();
  const availableTickets = tickets.filter((t) => !t.redeemedAt && new Date(t.expiresAt) > now);
  const redeemedTickets = tickets.filter((t) => t.redeemedAt);
  const expiredTickets = tickets.filter((t) => !t.redeemedAt && new Date(t.expiresAt) <= now);

  const displayTickets = viewMode === 'available'
    ? [...availableTickets, ...expiredTickets]
    : redeemedTickets;

  return (
    <View>
      <View className="flex-row bg-surface dark:bg-[#2C2C2E] rounded-lg p-1 mb-4">
        <TouchableOpacity
          onPress={() => setViewMode('available')}
          className={`flex-1 py-2 px-4 rounded-md ${
            viewMode === 'available' ? 'bg-white dark:bg-[#3A3A3C]' : ''
          }`}
          style={viewMode === 'available' ? {
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.1,
            shadowRadius: 2,
          } : {}}
        >
          <Text
            className={`text-center text-[13px] font-medium ${
              viewMode === 'available'
                ? 'text-black dark:text-white'
                : 'text-[#8E8E93]'
            }`}
          >
            Available ({availableTickets.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setViewMode('redeemed')}
          className={`flex-1 py-2 px-4 rounded-md ${
            viewMode === 'redeemed' ? 'bg-white dark:bg-[#3A3A3C]' : ''
          }`}
          style={viewMode === 'redeemed' ? {
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.1,
            shadowRadius: 2,
          } : {}}
        >
          <Text
            className={`text-center text-[13px] font-medium ${
              viewMode === 'redeemed'
                ? 'text-black dark:text-white'
                : 'text-[#8E8E93]'
            }`}
          >
            Redeemed ({redeemedTickets.length})
          </Text>
        </TouchableOpacity>
      </View>

      {displayTickets.length === 0 ? (
        <View className="py-8 items-center">
          <View className="w-12 h-12 rounded-full bg-surface dark:bg-[#2C2C2E] items-center justify-center mb-3">
            <Text className="text-[22px]">
              {viewMode === 'available' ? '🎫' : '✨'}
            </Text>
          </View>
          <Text className="text-[13px] text-[#8E8E93] text-center">
            {viewMode === 'available'
              ? 'No tickets available yet.\nWin duels to earn tickets!'
              : 'No redeemed tickets yet.\nUse your tickets to request rewards!'}
          </Text>
        </View>
      ) : (
        <View className="gap-3">
          {displayTickets.map((ticket) => (
            <TicketCard
              key={ticket.id}
              ticket={ticket}
              onUse={viewMode === 'available' ? onUseTicket : undefined}
              showOpponent
            />
          ))}
        </View>
      )}
    </View>
  );
}
