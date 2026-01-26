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
  endDate?: string;
  duelId?: string;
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
  metrics: DailyMetric[],
  trends: ReturnType<typeof calculateTrends>,
  opponentTrends?: ReturnType<typeof calculateTrends>
): string {
  const trendEmoji = (t: 'up' | 'down' | 'stable') =>
    t === 'up' ? '↑' : t === 'down' ? '↓' : '→';

  let prompt = `You are an insightful health analyst. Generate a comprehensive weekly health insights summary (4-5 sentences) based on the user's 7-day data.

Weekly Overview:
- Average Steps: ${trends.stepsAvg.toLocaleString()} ${trendEmoji(trends.stepsTrend)}
- Average Active Calories: ${trends.caloriesAvg} kcal ${trendEmoji(trends.caloriesTrend)}
- Average Sleep: ${Math.floor(trends.sleepAvg / 60)}h ${trends.sleepAvg % 60}m ${trendEmoji(trends.sleepTrend)}
- Average Score: ${trends.scoreAvg} points ${trendEmoji(trends.scoreTrend)}`;

  if (trends.bestDay) {
    prompt += `\n- Best Day: ${trends.bestDay.date} (${trends.bestDay.total_score} points)`;
  }
  if (trends.worstDay && trends.worstDay !== trends.bestDay) {
    prompt += `\n- Area for Improvement: ${trends.worstDay.date} (${trends.worstDay.total_score} points)`;
  }

  prompt += `\n\nDaily Breakdown:`;
  for (const metric of metrics.slice(-7)) {
    prompt += `\n${formatMetricForPrompt(metric)}`;
  }

  if (opponentTrends) {
    const scoreDiff = trends.scoreAvg - opponentTrends.scoreAvg;
    prompt += `

Duel Competition (Weekly):
- Your Weekly Average: ${trends.scoreAvg} points
- Opponent Weekly Average: ${opponentTrends.scoreAvg} points
- Weekly Difference: ${scoreDiff > 0 ? '+' : ''}${Math.round(scoreDiff)} points`;
  }

  prompt += `

Generate insights that:
1. Identify the user's strongest health area this week
2. Point out patterns or trends (improving/declining metrics)
3. Celebrate wins and acknowledge effort
4. Provide 2 specific, actionable goals for next week
${opponentTrends ? '5. Comment on duel performance and competitive standing' : ''}

Be analytical yet encouraging. Use data to support your insights.`;

  return prompt;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders() });
  }

  const trace = opik?.trace({
    name: 'generate-weekly-insights',
    metadata: {
      function: 'generateWeeklyInsights',
      timestamp: new Date().toISOString(),
    },
  });

  try {
    const { userId, endDate, duelId }: RequestBody = await req.json();

    if (!userId) {
      trace?.end({ output: { error: 'Missing userId' } });
      await opik?.flush();
      return errorResponse('Missing required field: userId', 400);
    }

    const end = endDate ? new Date(endDate) : new Date();
    const start = new Date(end);
    start.setDate(start.getDate() - 7);

    trace?.update({
      input: {
        userId,
        dateRange: { start: start.toISOString(), end: end.toISOString() },
        duelId,
      },
    });

    const fetchSpan = trace?.span({
      name: 'fetch-weekly-metrics',
      input: { userId, start: start.toISOString(), end: end.toISOString() },
    });

    const { data: metrics, error: metricsError } = await supabase
      .from('daily_metrics')
      .select('*')
      .eq('user_id', userId)
      .gte('date_local', start.toISOString().split('T')[0])
      .lte('date_local', end.toISOString().split('T')[0])
      .order('date_local', { ascending: true });

    if (metricsError || !metrics || metrics.length === 0) {
      fetchSpan?.end({ output: { error: 'No metrics found' } });
      trace?.end({ output: { error: 'No metrics found for this week' } });
      await opik?.flush();
      return errorResponse('No metrics found for this week', 404);
    }

    const userTrends = calculateTrends(metrics as DailyMetric[]);

    let opponentTrends: ReturnType<typeof calculateTrends> | undefined;
    if (duelId) {
      const { data: duel } = await supabase
        .from('duels')
        .select('member_a, member_b')
        .eq('id', duelId)
        .single();

      if (duel) {
        const opponentId = duel.member_a === userId ? duel.member_b : duel.member_a;
        const { data: opponentMetrics } = await supabase
          .from('daily_metrics')
          .select('*')
          .eq('user_id', opponentId)
          .gte('date_local', start.toISOString().split('T')[0])
          .lte('date_local', end.toISOString().split('T')[0])
          .order('date_local', { ascending: true });

        if (opponentMetrics && opponentMetrics.length > 0) {
          opponentTrends = calculateTrends(opponentMetrics as DailyMetric[]);
        }
      }
    }

    fetchSpan?.end({
      output: {
        metricsCount: metrics.length,
        hasOpponentData: !!opponentTrends,
        trends: {
          stepsAvg: userTrends.stepsAvg,
          scoreAvg: userTrends.scoreAvg,
        },
      },
    });

    const prompt = buildPrompt(metrics as DailyMetric[], userTrends, opponentTrends);

    const generationSpan = trace?.span({
      name: 'claude-generation',
      input: {
        promptLength: prompt.length,
        metricsCount: metrics.length,
        hasDuelContext: !!opponentTrends,
      },
    });

    const { text: insights, usage } = await generateCompletion(anthropic, prompt, {
      maxTokens: 800,
      systemPrompt: 'You are an expert health analyst who provides data-driven weekly health insights with actionable recommendations.',
    });

    generationSpan?.end({
      output: { insightsLength: insights.length },
      usage: {
        input_tokens: usage.inputTokens,
        output_tokens: usage.outputTokens,
        total_tokens: usage.totalTokens,
      },
    });

    trace?.end({
      output: { insights, metricsAnalyzed: metrics.length },
      usage: {
        input_tokens: usage.inputTokens,
        output_tokens: usage.outputTokens,
        total_tokens: usage.totalTokens,
      },
    });

    await opik?.flush();

    return jsonResponse({
      success: true,
      insights,
      trends: userTrends,
      metricsCount: metrics.length,
      dateRange: {
        start: start.toISOString().split('T')[0],
        end: end.toISOString().split('T')[0],
      },
      tokens: {
        input: usage.inputTokens,
        output: usage.outputTokens,
        total: usage.totalTokens,
      },
      cost: usage.cost,
      traceId: trace?.id || null,
    });
  } catch (error) {
    console.error('Error generating weekly insights:', error);
    trace?.end({ output: { error: error instanceof Error ? error.message : 'Unknown error' } });
    await opik?.flush();
    return errorResponse(error instanceof Error ? error.message : 'Internal server error');
  }
});
