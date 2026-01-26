import { useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/lib/supabase/AuthProvider';

export interface WeeklyTrends {
  stepsAvg: number;
  stepsTrend: 'up' | 'down' | 'stable';
  caloriesAvg: number;
  caloriesTrend: 'up' | 'down' | 'stable';
  sleepAvg: number;
  sleepTrend: 'up' | 'down' | 'stable';
  scoreAvg: number;
  scoreTrend: 'up' | 'down' | 'stable';
  bestDay: { date: string; total_score: number } | null;
  worstDay: { date: string; total_score: number } | null;
}

export interface WeeklyInsightsData {
  insights: string;
  trends: WeeklyTrends;
  metricsCount: number;
  dateRange: {
    start: string;
    end: string;
  };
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

export function useWeeklyInsights() {
  const { user } = useAuth();
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateInsights = useCallback(
    async (endDate?: string, duelId?: string): Promise<WeeklyInsightsData> => {
      if (!user) {
        throw new Error('Must be logged in to generate insights');
      }

      try {
        setIsGenerating(true);
        setError(null);

        const { data, error: fnError } = await supabase.functions.invoke('generateWeeklyInsights', {
          body: {
            userId: user.id,
            endDate,
            duelId,
          },
        });

        if (fnError) {
          throw fnError;
        }

        if (!data || !data.success) {
          throw new Error(data?.error || 'Failed to generate insights');
        }

        return {
          insights: data.insights,
          trends: data.trends,
          metricsCount: data.metricsCount,
          dateRange: data.dateRange,
          tokens: data.tokens,
          cost: data.cost,
          traceId: data.traceId,
        };
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to generate insights';
        setError(errorMsg);
        throw err;
      } finally {
        setIsGenerating(false);
      }
    },
    [user]
  );

  const getThisWeekInsights = useCallback(
    async (duelId?: string): Promise<WeeklyInsightsData> => {
      return generateInsights(undefined, duelId);
    },
    [generateInsights]
  );

  return {
    generateInsights,
    getThisWeekInsights,
    isGenerating,
    error,
  };
}
