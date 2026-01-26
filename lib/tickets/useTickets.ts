import { useState, useCallback, useEffect, useMemo } from 'react';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { useDuels } from '@/lib/duels/useDuels';
import { supabase } from '@/lib/supabase/client';
import { format, subDays, startOfWeek } from 'date-fns';
import type { TicketWithDuel, TicketStats } from '@/types/health';

export function useTickets() {
  const { user } = useAuth();
  const { activeDuel, opponent } = useDuels();
  const [tickets, setTickets] = useState<TicketWithDuel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadTickets = useCallback(async () => {
    if (!user) {
      setTickets([]);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const { data, error: queryError } = await supabase
        .from('tickets')
        .select(`
          *,
          duel:duels!inner(
            id,
            member_a,
            member_b,
            user_a:profiles!duels_member_a_fkey(id, display_name),
            user_b:profiles!duels_member_b_fkey(id, display_name)
          )
        `)
        .eq('owner_user_id', user.id)
        .order('awarded_at', { ascending: false });

      if (queryError) throw queryError;

      const ticketsWithDuel: TicketWithDuel[] = (data || []).map((t: any) => {
        const duel = t.duel;
        const isUserA = duel.member_a === user.id;
        const opponentProfile = isUserA ? duel.user_b : duel.user_a;

        return {
          id: t.id,
          duelId: t.duel_id,
          ownerUserId: t.owner_user_id,
          awardedFor: t.awarded_for,
          awardedAt: t.awarded_at,
          expiresAt: t.expires_at,
          redeemedAt: t.redeemed_at,
          redemptionNote: t.redemption_note,
          opponentName: opponentProfile?.display_name || 'Unknown',
          opponentId: opponentProfile?.id || '',
        };
      });

      setTickets(ticketsWithDuel);
    } catch (err) {
      console.error('[useTickets] Error loading tickets:', err);
      setError(err instanceof Error ? err.message : 'Failed to load tickets');
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const redeemTicket = useCallback(
    async (ticketId: string, note: string | null): Promise<void> => {
      if (!user) throw new Error('Must be logged in');

      try {
        setIsRedeeming(true);
        setError(null);

        const { error: updateError } = await supabase
          .from('tickets')
          .update({
            redeemed_at: new Date().toISOString(),
            redemption_note: note,
          })
          .eq('id', ticketId)
          .eq('owner_user_id', user.id);

        if (updateError) throw updateError;

        await loadTickets();
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to redeem ticket';
        setError(errorMsg);
        throw err;
      } finally {
        setIsRedeeming(false);
      }
    },
    [user, loadTickets]
  );

  const stats = useMemo((): TicketStats => {
    const now = new Date();
    const weekStart = format(startOfWeek(now), 'yyyy-MM-dd');
    const monthAgo = format(subDays(now, 30), 'yyyy-MM-dd');

    const available = tickets.filter((t) => !t.redeemedAt && new Date(t.expiresAt) > now);
    const redeemed = tickets.filter((t) => t.redeemedAt);

    const earnedThisWeek = tickets.filter((t) => t.awardedAt >= weekStart).length;
    const earnedThisMonth = tickets.filter((t) => t.awardedAt >= monthAgo).length;

    const dailyWins = tickets.filter((t) => t.awardedFor === 'daily_win').length;
    const weeklyWins = tickets.filter((t) => t.awardedFor === 'weekly_win').length;
    const streakBonuses = tickets.filter((t) => t.awardedFor === 'streak_bonus').length;

    const currentDuelTickets = activeDuel
      ? tickets.filter((t) => t.duelId === activeDuel.id).length
      : 0;
    const currentDuelRedeemed = activeDuel
      ? tickets.filter((t) => t.duelId === activeDuel.id && t.redeemedAt).length
      : 0;

    return {
      totalTickets: tickets.length,
      availableTickets: available.length,
      redeemedTickets: redeemed.length,
      earnedThisWeek,
      earnedThisMonth,
      dailyWins,
      weeklyWins,
      streakBonuses,
      currentStreak: 0,
      longestStreak: 0,
      currentDuelTickets,
      currentDuelRedeemed,
    };
  }, [tickets, activeDuel]);

  const availableForCurrentDuel = useMemo(() => {
    if (!activeDuel) return [];
    const now = new Date();
    return tickets.filter(
      (t) => t.duelId === activeDuel.id && !t.redeemedAt && new Date(t.expiresAt) > now
    );
  }, [tickets, activeDuel]);

  const redeemedForCurrentDuel = useMemo(() => {
    if (!activeDuel) return [];
    return tickets.filter((t) => t.duelId === activeDuel.id && t.redeemedAt);
  }, [tickets, activeDuel]);

  return {
    tickets,
    stats,
    isLoading,
    isRedeeming,
    error,
    availableForCurrentDuel,
    redeemedForCurrentDuel,
    opponent,
    activeDuel,
    redeemTicket,
    refresh: loadTickets,
  };
}
