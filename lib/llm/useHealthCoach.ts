import { useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/lib/supabase/AuthProvider';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface HealthCoachResponse {
  answer: string;
  hasHealthData: boolean;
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

export function useHealthCoach() {
  const { user } = useAuth();
  const [isAsking, setIsAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conversation, setConversation] = useState<ChatMessage[]>([]);

  const askQuestion = useCallback(
    async (question: string): Promise<HealthCoachResponse> => {
      if (!user) {
        throw new Error('Must be logged in to ask questions');
      }

      if (question.length > 500) {
        throw new Error('Question must be under 500 characters');
      }

      try {
        setIsAsking(true);
        setError(null);

        const { data, error: fnError } = await supabase.functions.invoke('askHealthCoach', {
          body: {
            userId: user.id,
            question,
            conversationHistory: conversation.slice(-4),
          },
        });

        if (fnError) {
          throw fnError;
        }

        if (!data || !data.success) {
          throw new Error(data?.error || 'Failed to get answer');
        }

        setConversation((prev) => [
          ...prev,
          { role: 'user', content: question },
          { role: 'assistant', content: data.answer },
        ]);

        return {
          answer: data.answer,
          hasHealthData: data.hasHealthData,
          tokens: data.tokens,
          cost: data.cost,
          traceId: data.traceId,
        };
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to get answer';
        setError(errorMsg);
        throw err;
      } finally {
        setIsAsking(false);
      }
    },
    [user, conversation]
  );

  const clearConversation = useCallback(() => {
    setConversation([]);
  }, []);

  const suggestedQuestions = [
    "How was my sleep this week?",
    "What's my best performing health area?",
    "How can I improve my score tomorrow?",
    "Am I getting enough exercise?",
    "What trends do you see in my data?",
  ];

  return {
    askQuestion,
    clearConversation,
    conversation,
    suggestedQuestions,
    isAsking,
    error,
  };
}
