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
}

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY')!;
const opikApiKey = Deno.env.get('OPIK_API_KEY');
const opikWorkspace = Deno.env.get('OPIK_WORKSPACE');

const supabase = createClient(supabaseUrl, supabaseServiceKey);
const anthropic = createAnthropicClient(anthropicKey);
const opik = opikApiKey && opikWorkspace ? createOpikClient(opikApiKey, opikWorkspace) : null;

function getDayOfWeek(): string {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return days[new Date().getDay()];
}

function buildPrompt(
  yesterdayMetric: DailyMetric | null,
  weekTrends: ReturnType<typeof calculateTrends>,
  streakDays: number
): string {
  const dayOfWeek = getDayOfWeek();

  let prompt = `You are an energizing morning health coach. Generate a personalized morning briefing (4-5 sentences) to start the user's ${dayOfWeek}.

`;

  if (yesterdayMetric) {
    prompt += `Yesterday's Performance:
${formatMetricForPrompt(yesterdayMetric)}

`;
  } else {
    prompt += `Note: No data from yesterday - this might be the user's first day or they didn't sync.

`;
  }

  prompt += `Weekly Trends:
- Average Steps: ${weekTrends.stepsAvg.toLocaleString()} (${weekTrends.stepsTrend === 'up' ? 'improving' : weekTrends.stepsTrend === 'down' ? 'declining' : 'stable'})
- Average Sleep: ${Math.floor(weekTrends.sleepAvg / 60)}h ${weekTrends.sleepAvg % 60}m (${weekTrends.sleepTrend === 'up' ? 'improving' : weekTrends.sleepTrend === 'down' ? 'declining' : 'stable'})
- Average Score: ${weekTrends.scoreAvg} points

Current Streak: ${streakDays} day${streakDays !== 1 ? 's' : ''} of activity

Generate a morning briefing that:
1. Greets them warmly for ${dayOfWeek}
2. ${yesterdayMetric ? 'Briefly acknowledges yesterday (1 highlight or area to improve)' : 'Welcomes them to a fresh start'}
3. Sets ONE specific, achievable goal for today based on their trends
4. Ends with an energizing, motivational send-off

Keep it concise, personal, and motivating. Use a warm, encouraging tone.`;

  return prompt;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders() });
  }

  const trace = opik?.trace({
    name: 'generate-morning-briefing',
    metadata: {
      function: 'generateMorningBriefing',
      timestamp: new Date().toISOString(),
    },
  });

  try {
    const { userId }: RequestBody = await req.json();

    if (!userId) {
      trace?.end({ output: { error: 'Missing userId' } });
      await opik?.flush();
      return errorResponse('Missing required field: userId', 400);
    }

    trace?.update({ input: { userId } });

    const fetchSpan = trace?.span({
      name: 'fetch-user-data',
      input: { userId },
    });

    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);

    const { data: yesterdayData } = await supabase
      .from('daily_metrics')
      .select('*')
      .eq('user_id', userId)
      .eq('date_local', yesterday.toISOString().split('T')[0])
      .single();

    const { data: weekData } = await supabase
      .from('daily_metrics')
      .select('*')
      .eq('user_id', userId)
      .gte('date_local', weekAgo.toISOString().split('T')[0])
      .lte('date_local', today.toISOString().split('T')[0])
      .order('date_local', { ascending: true });

    const weekMetrics = (weekData || []) as DailyMetric[];
    const weekTrends = calculateTrends(weekMetrics);

    let streakDays = 0;
    if (weekMetrics.length > 0) {
      const sortedByDate = [...weekMetrics].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );
      for (const metric of sortedByDate) {
        if (metric.total_score > 0) {
          streakDays++;
        } else {
          break;
        }
      }
    }

    fetchSpan?.end({
      output: {
        hasYesterdayData: !!yesterdayData,
        weekDataCount: weekMetrics.length,
        streakDays,
      },
    });

    const prompt = buildPrompt(
      yesterdayData as DailyMetric | null,
      weekTrends,
      streakDays
    );

    const generationSpan = trace?.span({
      name: 'claude-generation',
      input: { promptLength: prompt.length },
    });

    const { text: briefing, usage } = await generateCompletion(anthropic, prompt, {
      maxTokens: 400,
      systemPrompt: 'You are an energizing, supportive morning health coach who helps people start their day with purpose and motivation.',
    });

    generationSpan?.end({
      output: { briefingLength: briefing.length },
      usage: {
        input_tokens: usage.inputTokens,
        output_tokens: usage.outputTokens,
        total_tokens: usage.totalTokens,
      },
    });

    trace?.end({
      output: { briefing, streakDays },
      usage: {
        input_tokens: usage.inputTokens,
        output_tokens: usage.outputTokens,
        total_tokens: usage.totalTokens,
      },
    });

    await opik?.flush();

    return jsonResponse({
      success: true,
      briefing,
      dayOfWeek: getDayOfWeek(),
      streakDays,
      hasYesterdayData: !!yesterdayData,
      tokens: {
        input: usage.inputTokens,
        output: usage.outputTokens,
        total: usage.totalTokens,
      },
      cost: usage.cost,
      traceId: trace?.id || null,
    });
  } catch (error) {
    console.error('Error generating morning briefing:', error);
    trace?.end({ output: { error: error instanceof Error ? error.message : 'Unknown error' } });
    await opik?.flush();
    return errorResponse(error instanceof Error ? error.message : 'Internal server error');
  }
});
