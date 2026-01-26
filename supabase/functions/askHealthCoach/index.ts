import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.90.1';
import {
  createAnthropicClient,
  createOpikClient,
  generateCompletion,
  corsHeaders,
  jsonResponse,
  errorResponse,
  formatMetricForPrompt,
  calculateTrends,
  type DailyMetric,
} from '../_shared/ai.ts';

interface RequestBody {
  userId: string;
  question: string;
  conversationHistory?: Array<{ role: 'user' | 'assistant'; content: string }>;
}

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY')!;
const opikApiKey = Deno.env.get('OPIK_API_KEY');
const opikWorkspace = Deno.env.get('OPIK_WORKSPACE');

const supabase = createClient(supabaseUrl, supabaseServiceKey);
const anthropic = createAnthropicClient(anthropicKey);
const opik = opikApiKey && opikWorkspace ? createOpikClient(opikApiKey, opikWorkspace) : null;

function buildPrompt(
  question: string,
  recentMetrics: DailyMetric[],
  trends: ReturnType<typeof calculateTrends>
): string {
  let prompt = `You are a knowledgeable health coach assistant. Answer the user's question using their health data context.

User's Health Data (Last 7 Days):
`;

  if (recentMetrics.length > 0) {
    for (const metric of recentMetrics.slice(-7)) {
      prompt += `\n${formatMetricForPrompt(metric)}\n`;
    }

    prompt += `
Weekly Summary:
- Average Steps: ${trends.stepsAvg.toLocaleString()} (${trends.stepsTrend})
- Average Calories: ${trends.caloriesAvg} kcal (${trends.caloriesTrend})
- Average Sleep: ${Math.floor(trends.sleepAvg / 60)}h ${trends.sleepAvg % 60}m (${trends.sleepTrend})
- Average Score: ${trends.scoreAvg} points (${trends.scoreTrend})
`;
    if (trends.bestDay) {
      prompt += `- Best Day: ${trends.bestDay.date} (${trends.bestDay.total_score} pts)\n`;
    }
  } else {
    prompt += `No health data available yet.\n`;
  }

  prompt += `
User Question: ${question}

Guidelines:
- Be helpful, accurate, and supportive
- Reference their actual data when relevant
- If asking about something not in the data, acknowledge what you can and can't see
- Keep responses concise (2-4 sentences) unless they ask for detail
- Don't give medical advice - suggest consulting a doctor for health concerns
- Be encouraging but honest`;

  return prompt;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders() });
  }

  const trace = opik?.trace({
    name: 'ask-health-coach',
    metadata: {
      function: 'askHealthCoach',
      timestamp: new Date().toISOString(),
    },
  });

  try {
    const { userId, question, conversationHistory }: RequestBody = await req.json();

    if (!userId || !question) {
      trace?.end({ output: { error: 'Missing required fields' } });
      await opik?.flush();
      return errorResponse('Missing required fields: userId, question', 400);
    }

    if (question.length > 500) {
      trace?.end({ output: { error: 'Question too long' } });
      await opik?.flush();
      return errorResponse('Question must be under 500 characters', 400);
    }

    trace?.update({ input: { userId, questionLength: question.length } });

    const fetchSpan = trace?.span({
      name: 'fetch-user-data',
      input: { userId },
    });

    const today = new Date();
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);

    const { data: metrics } = await supabase
      .from('daily_metrics')
      .select('*')
      .eq('user_id', userId)
      .gte('date_local', weekAgo.toISOString().split('T')[0])
      .lte('date_local', today.toISOString().split('T')[0])
      .order('date_local', { ascending: true });

    const recentMetrics = (metrics || []) as DailyMetric[];
    const trends = calculateTrends(recentMetrics);

    fetchSpan?.end({
      output: { metricsCount: recentMetrics.length },
    });

    const prompt = buildPrompt(question, recentMetrics, trends);

    const generationSpan = trace?.span({
      name: 'claude-generation',
      input: {
        questionLength: question.length,
        hasHistory: !!(conversationHistory && conversationHistory.length > 0),
        metricsCount: recentMetrics.length,
      },
    });

    let fullPrompt = prompt;
    if (conversationHistory && conversationHistory.length > 0) {
      const historyText = conversationHistory
        .slice(-4)
        .map((msg) => `${msg.role === 'user' ? 'User' : 'Coach'}: ${msg.content}`)
        .join('\n');
      fullPrompt = `Previous conversation:\n${historyText}\n\n${prompt}`;
    }

    const { text: answer, usage } = await generateCompletion(anthropic, fullPrompt, {
      maxTokens: 500,
      systemPrompt: 'You are a friendly, knowledgeable health coach assistant. You help users understand their health data and provide supportive guidance. Never give medical diagnoses or replace professional medical advice.',
    });

    generationSpan?.end({
      output: { answerLength: answer.length },
      usage: {
        input_tokens: usage.inputTokens,
        output_tokens: usage.outputTokens,
        total_tokens: usage.totalTokens,
      },
    });

    trace?.end({
      output: { answer },
      usage: {
        input_tokens: usage.inputTokens,
        output_tokens: usage.outputTokens,
        total_tokens: usage.totalTokens,
      },
    });

    await opik?.flush();

    return jsonResponse({
      success: true,
      answer,
      hasHealthData: recentMetrics.length > 0,
      tokens: {
        input: usage.inputTokens,
        output: usage.outputTokens,
        total: usage.totalTokens,
      },
      cost: usage.cost,
      traceId: trace?.id || null,
    });
  } catch (error) {
    console.error('Error in health coach:', error);
    trace?.end({ output: { error: error instanceof Error ? error.message : 'Unknown error' } });
    await opik?.flush();
    return errorResponse(error instanceof Error ? error.message : 'Internal server error');
  }
});
