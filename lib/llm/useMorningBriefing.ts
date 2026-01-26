import { useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/lib/supabase/AuthProvider';

export interface MorningBriefingData {
  briefing: string;
  dayOfWeek: string;
  streakDays: number;
  hasYesterdayData: boolean;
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

export function useMorningBriefing() {
  const { user } = useAuth();
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateBriefing = useCallback(async (): Promise<MorningBriefingData> => {
    if (!user) {
      throw new Error('Must be logged in to generate briefing');
    }

    try {
      setIsGenerating(true);
      setError(null);

      const { data, error: fnError } = await supabase.functions.invoke('generateMorningBriefing', {
        body: { userId: user.id },
      });

      if (fnError) {
        throw fnError;
      }

      if (!data || !data.success) {
        throw new Error(data?.error || 'Failed to generate briefing');
      }

      return {
        briefing: data.briefing,
        dayOfWeek: data.dayOfWeek,
        streakDays: data.streakDays,
        hasYesterdayData: data.hasYesterdayData,
        tokens: data.tokens,
        cost: data.cost,
        traceId: data.traceId,
      };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to generate briefing';
      setError(errorMsg);
      throw err;
    } finally {
      setIsGenerating(false);
    }
  }, [user]);

  return {
    generateBriefing,
    isGenerating,
    error,
  };
}
