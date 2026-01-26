import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.90.1';
import {
  createAnthropicClient,
  createOpikClient,
  generateCompletion,
  corsHeaders,
  jsonResponse,
  errorResponse,
  calculateTrends,
  type DailyMetric,
} from '../_shared/ai.ts';

type CoachingCategory = 'move' | 'train' | 'recover' | 'general';

interface RequestBody {
  userId: string;
  category?: CoachingCategory;
  context?: string;
}

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY')!;
const opikApiKey = Deno.env.get('OPIK_API_KEY');
const opikWorkspace = Deno.env.get('OPIK_WORKSPACE');

const supabase = createClient(supabaseUrl, supabaseServiceKey);
const anthropic = createAnthropicClient(anthropicKey);
const opik = opikApiKey && opikWorkspace ? createOpikClient(opikApiKey, opikWorkspace) : null;

function determineWeakestArea(trends: ReturnType<typeof calculateTrends>, metrics: DailyMetric[]): CoachingCategory {
  if (metrics.length === 0) return 'general';

  const avgMoveScore = metrics.reduce((sum, m) => sum + m.move_score, 0) / metrics.length;
  const avgTrainScore = metrics.reduce((sum, m) => sum + m.train_score, 0) / metrics.length;
  const avgRecoverScore = metrics.reduce((sum, m) => sum + m.recover_score, 0) / metrics.length;

  const scores = [
    { category: 'move' as CoachingCategory, score: avgMoveScore },
    { category: 'train' as CoachingCategory, score: avgTrainScore },
    { category: 'recover' as CoachingCategory, score: avgRecoverScore },
  ];

  scores.sort((a, b) => a.score - b.score);
  return scores[0].category;
}

function buildPrompt(
  category: CoachingCategory,
  trends: ReturnType<typeof calculateTrends>,
  metrics: DailyMetric[],
  context?: string
): string {
  const categoryDescriptions = {
    move: 'daily movement and step count',
    train: 'workout and exercise routines',
    recover: 'sleep quality and recovery',
    general: 'overall health and wellness',
  };

  const avgMoveScore = metrics.length > 0
    ? Math.round(metrics.reduce((sum, m) => sum + m.move_score, 0) / metrics.length)
    : 0;
  const avgTrainScore = metrics.length > 0
    ? Math.round(metrics.reduce((sum, m) => sum + m.train_score, 0) / metrics.length)
    : 0;
  const avgRecoverScore = metrics.length > 0
    ? Math.round(metrics.reduce((sum, m) => sum + m.recover_score, 0) / metrics.length)
    : 0;

  let prompt = `You are an expert health coach specializing in ${categoryDescriptions[category]}. Generate ONE specific, actionable coaching tip.

User's Recent Stats (7-day average):
- Steps: ${trends.stepsAvg.toLocaleString()} per day
- Active Calories: ${trends.caloriesAvg} kcal per day
- Sleep: ${Math.floor(trends.sleepAvg / 60)}h ${trends.sleepAvg % 60}m per night
- Move Score: ${avgMoveScore}/100
- Train Score: ${avgTrainScore}/100
- Recover Score: ${avgRecoverScore}/100

Trends:
- Steps: ${trends.stepsTrend === 'up' ? 'Improving' : trends.stepsTrend === 'down' ? 'Declining' : 'Stable'}
- Calories: ${trends.caloriesTrend === 'up' ? 'Improving' : trends.caloriesTrend === 'down' ? 'Declining' : 'Stable'}
- Sleep: ${trends.sleepTrend === 'up' ? 'Improving' : trends.sleepTrend === 'down' ? 'Declining' : 'Stable'}`;

  if (context) {
    prompt += `\n\nAdditional Context: ${context}`;
  }

  prompt += `

Generate a coaching tip that:
1. Is specific to ${categoryDescriptions[category]}
2. Acknowledges the user's current performance level
3. Provides ONE clear, actionable recommendation
4. Includes a measurable goal or target when applicable
5. Is encouraging and supportive in tone

Keep the response to 2-3 sentences maximum. Be specific and practical.`;

  return prompt;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders() });
  }

  const trace = opik?.trace({
    name: 'generate-coaching-tip',
    metadata: {
      function: 'generateCoachingTip',
      timestamp: new Date().toISOString(),
    },
  });

  try {
    const { userId, category, context }: RequestBody = await req.json();

    if (!userId) {
      trace?.end({ output: { error: 'Missing userId' } });
      await opik?.flush();
      return errorResponse('Missing required field: userId', 400);
    }

    trace?.update({ input: { userId, category, context } });

    const fetchSpan = trace?.span({
      name: 'fetch-user-data',
      input: { userId },
    });

    const end = new Date();
    const start = new Date(end);
    start.setDate(start.getDate() - 7);

    const { data: metrics, error: metricsError } = await supabase
      .from('daily_metrics')
      .select('*')
      .eq('user_id', userId)
      .gte('date_local', start.toISOString().split('T')[0])
      .lte('date_local', end.toISOString().split('T')[0])
      .order('date_local', { ascending: true });

    const typedMetrics = (metrics || []) as DailyMetric[];
    const trends = calculateTrends(typedMetrics);

    const effectiveCategory = category || determineWeakestArea(trends, typedMetrics);

    fetchSpan?.end({
      output: {
        metricsCount: typedMetrics.length,
        selectedCategory: effectiveCategory,
        wasAutoSelected: !category,
      },
    });

    const prompt = buildPrompt(effectiveCategory, trends, typedMetrics, context);

    const generationSpan = trace?.span({
      name: 'claude-generation',
      input: {
        category: effectiveCategory,
        promptLength: prompt.length,
        hasContext: !!context,
      },
    });

    const { text: tip, usage } = await generateCompletion(anthropic, prompt, {
      maxTokens: 300,
      systemPrompt: 'You are a supportive, knowledgeable health coach who gives practical, personalized advice.',
    });

    generationSpan?.end({
      output: { tipLength: tip.length },
      usage: {
        input_tokens: usage.inputTokens,
        output_tokens: usage.outputTokens,
        total_tokens: usage.totalTokens,
      },
    });

    trace?.end({
      output: { tip, category: effectiveCategory },
      usage: {
        input_tokens: usage.inputTokens,
        output_tokens: usage.outputTokens,
        total_tokens: usage.totalTokens,
      },
    });

    await opik?.flush();

    return jsonResponse({
      success: true,
      tip,
      category: effectiveCategory,
      wasAutoSelected: !category,
      tokens: {
        input: usage.inputTokens,
        output: usage.outputTokens,
        total: usage.totalTokens,
      },
      cost: usage.cost,
      traceId: trace?.id || null,
    });
  } catch (error) {
    console.error('Error generating coaching tip:', error);
    trace?.end({ output: { error: error instanceof Error ? error.message : 'Unknown error' } });
    await opik?.flush();
    return errorResponse(error instanceof Error ? error.message : 'Internal server error');
  }
});
