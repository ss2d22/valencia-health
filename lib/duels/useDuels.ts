import { useState, useCallback, useEffect } from 'react';
import { useAuth } from '@/lib/supabase/AuthProvider';
import {
  createDuel,
  joinDuel,
  getUserDuels,
  leaveDuel,
  getOpponent,
  type Duel,
  type DuelWithProfiles,
} from './duelManager';

/**
 * Hook for managing duels
 * Provides functions to create, join, and manage duels
 *
 * @example
 * const { duels, activeDuel, createNewDuel, joinByCode, isLoading } = useDuels();
 */
export function useDuels() {
  const { user } = useAuth();
  const [duels, setDuels] = useState<DuelWithProfiles[]>([]);
  const [activeDuel, setActiveDuel] = useState<DuelWithProfiles | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /**
   * Load user's duels
   */
  const loadDuels = useCallback(async () => {
    if (!user) {
      setDuels([]);
      setActiveDuel(null);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const userDuels = await getUserDuels(user.id);
      setDuels(userDuels);

      // Set active duel (first active duel, or first pending duel if no active)
      const active = userDuels.find((d) => d.status === 'active');
      const pending = userDuels.find((d) => d.status === 'pending');
      setActiveDuel(active || pending || null);
    } catch (err) {
      console.error('[useDuels] Error loading duels:', err);
      setError(err instanceof Error ? err.message : 'Failed to load duels');
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  /**
   * Load duels on mount and when user changes
   */
  useEffect(() => {
    loadDuels();
  }, [loadDuels]);

  /**
   * Create a new duel
   */
  const createNewDuel = useCallback(async (): Promise<Duel> => {
    if (!user) {
      throw new Error('Must be logged in to create a duel');
    }

    try {
      setError(null);

      const duel = await createDuel(user.id);

      // Reload duels to get updated list
      await loadDuels();

      return duel;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to create duel';
      setError(errorMsg);
      throw err;
    }
  }, [user, loadDuels]);

  /**
   * Join a duel by invite code
   */
  const joinByCode = useCallback(
    async (inviteCode: string): Promise<Duel> => {
      if (!user) {
        throw new Error('Must be logged in to join a duel');
      }

      try {
        setError(null);

        const duel = await joinDuel(user.id, inviteCode);

        // Reload duels to get updated list
        await loadDuels();

        return duel;
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to join duel';
        setError(errorMsg);
        throw err;
      }
    },
    [user, loadDuels]
  );

  /**
   * Leave/cancel a duel
   */
  const leave = useCallback(
    async (duelId: string): Promise<void> => {
      if (!user) {
        throw new Error('Must be logged in');
      }

      try {
        setError(null);

        await leaveDuel(user.id, duelId);

        // Reload duels to get updated list
        await loadDuels();
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to leave duel';
        setError(errorMsg);
        throw err;
      }
    },
    [user, loadDuels]
  );

  /**
   * Get opponent for current active duel
   */
  const opponent = activeDuel && user ? getOpponent(user.id, activeDuel) : null;

  /**
   * Check if user has an active duel
   */
  const hasActiveDuel = !!activeDuel && activeDuel.status === 'active';

  /**
   * Check if user has a pending duel
   */
  const hasPendingDuel = !!activeDuel && activeDuel.status === 'pending';

  return {
    // State
    duels,
    activeDuel,
    opponent,
    isLoading,
    error,
    hasActiveDuel,
    hasPendingDuel,

    // Functions
    createNewDuel,
    joinByCode,
    leaveDuel: leave,
    refresh: loadDuels,
  };
}
