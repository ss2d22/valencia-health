import { useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/lib/supabase/AuthProvider';

export type CoachingCategory = 'move' | 'train' | 'recover' | 'general';

export interface CoachingTipData {
  tip: string;
  category: CoachingCategory;
  wasAutoSelected: boolean;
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
  traceId: string | null;
}

export function useCoachingTip() {
  const { user } = useAuth();
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateTip = useCallback(
    async (category?: CoachingCategory, context?: string): Promise<CoachingTipData> => {
      if (!user) {
        throw new Error('Must be logged in to generate coaching tip');
      }

      try {
        setIsGenerating(true);
        setError(null);

        const { data, error: fnError } = await supabase.functions.invoke('generateCoachingTip', {
          body: {
            userId: user.id,
            category,
            context,
          },
        });

        if (fnError) {
          throw fnError;
        }

        if (!data || !data.success) {
          throw new Error(data?.error || 'Failed to generate coaching tip');
        }

        return {
          tip: data.tip,
          category: data.category,
          wasAutoSelected: data.wasAutoSelected,
          tokens: data.tokens,
          cost: data.cost,
          traceId: data.traceId,
        };
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to generate coaching tip';
        setError(errorMsg);
        throw err;
      } finally {
        setIsGenerating(false);
      }
    },
    [user]
  );

  const getMoveTip = useCallback(
    async (context?: string): Promise<CoachingTipData> => {
      return generateTip('move', context);
    },
    [generateTip]
  );

  const getTrainTip = useCallback(
    async (context?: string): Promise<CoachingTipData> => {
      return generateTip('train', context);
    },
    [generateTip]
  );

  const getRecoverTip = useCallback(
    async (context?: string): Promise<CoachingTipData> => {
      return generateTip('recover', context);
    },
    [generateTip]
  );

  const getSmartTip = useCallback(
    async (context?: string): Promise<CoachingTipData> => {
      return generateTip(undefined, context);
    },
    [generateTip]
  );

  return {
    generateTip,
    getMoveTip,
    getTrainTip,
    getRecoverTip,
    getSmartTip,
    isGenerating,
    error,
  };
}
