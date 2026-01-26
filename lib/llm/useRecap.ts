import { useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/lib/supabase/AuthProvider';

export interface RecapData {
  recap: string;
  tokens: {
    input: number;
    output: number;
    total: number;
  };
  cost: {
    input: number;
    output: number;
    total: number;
  };
}

export interface StoredRecap {
  id: string;
  userId: string;
  duelId: string | null;
  date: string;
  recapText: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  createdAt: string;
  rating: number | null;
}

export function useRecap() {
  const { user } = useAuth();
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateRecap = useCallback(
    async (date: string, duelId?: string): Promise<RecapData> => {
      if (!user) {
        throw new Error('Must be logged in to generate recap');
      }

      try {
        setIsGenerating(true);
        setError(null);

        const { data, error: fnError } = await supabase.functions.invoke('generateDailyRecap', {
          body: {
            userId: user.id,
            date,
            duelId,
          },
        });

        if (fnError) {
          throw fnError;
        }

        if (!data || !data.success) {
          throw new Error(data?.error || 'Failed to generate recap');
        }

        return {
          recap: data.recap,
          tokens: data.tokens,
          cost: data.cost,
        };
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to generate recap';
        setError(errorMsg);
        throw err;
      } finally {
        setIsGenerating(false);
      }
    },
    [user]
  );

  const getRecap = useCallback(
    async (date: string, duelId?: string): Promise<StoredRecap | null> => {
      if (!user) {
        return null;
      }

      try {
        setError(null);

        if (!duelId) {
          return null;
        }

        const { data, error: queryError } = await supabase
          .from('recaps')
          .select('*')
          .eq('duel_id', duelId)
          .eq('date_local', date)
          .order('created_at', { ascending: false })
          .limit(1)
          .single();

        if (queryError || !data) {
          return null;
        }

        return {
          id: data.id,
          userId: user.id,
          duelId: data.duel_id,
          date: data.date_local,
          recapText: data.recap_text,
          model: data.model_version,
          inputTokens: 0,
          outputTokens: 0,
          createdAt: data.created_at,
          rating: data.user_rating,
        };
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to fetch recap';
        setError(errorMsg);
        return null;
      }
    },
    [user]
  );

  const rateRecap = useCallback(async (recapId: string, rating: 1 | -1): Promise<void> => {
    try {
      setError(null);

      const { error: updateError } = await supabase
        .from('recaps')
        .update({ user_rating: rating })
        .eq('id', recapId);

      if (updateError) {
        throw updateError;
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to rate recap';
      setError(errorMsg);
      throw err;
    }
  }, []);

  const getOrGenerateRecap = useCallback(
    async (date: string, duelId?: string): Promise<string> => {
      if (duelId) {
        const existing = await getRecap(date, duelId);
        if (existing) {
          return existing.recapText;
        }
      }

      const { recap } = await generateRecap(date, duelId);
      return recap;
    },
    [getRecap, generateRecap]
  );

  return {
    generateRecap,
    getRecap,
    rateRecap,
    getOrGenerateRecap,
    isGenerating,
    error,
  };
}
