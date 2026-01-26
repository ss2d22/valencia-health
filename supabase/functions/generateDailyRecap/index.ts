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
  type DailyMetric,
} from '../_shared/ai.ts';

interface RequestBody {
  userId: string;
  date: string;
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

function buildPrompt(metric: DailyMetric, opponentMetric?: DailyMetric): string {
  let prompt = `You are a supportive health coach. Generate a brief, motivational daily recap (3-4 sentences) for a user's health data.

Today's Stats:
${formatMetricForPrompt(metric)}`;

  if (opponentMetric) {
    const scoreDiff = metric.total_score - opponentMetric.total_score;
    prompt += `

Duel Status:
- Your Score: ${metric.total_score}
- Opponent Score: ${opponentMetric.total_score}
- Difference: ${scoreDiff > 0 ? '+' : ''}${scoreDiff} points`;
  }

  prompt += `

Generate a recap that:
1. Highlights the user's best achievement today
2. Provides encouraging feedback
3. Gives one specific actionable tip for tomorrow
${opponentMetric ? '4. Mentions the duel competition status' : ''}

Keep it positive, personal, and motivating. Use a friendly, conversational tone.`;

  return prompt;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders() });
  }

  const trace = opik?.trace({
    name: 'generate-daily-recap',
    metadata: {
      function: 'generateDailyRecap',
      timestamp: new Date().toISOString(),
    },
  });

  try {
    const { userId, date, duelId }: RequestBody = await req.json();

    if (!userId || !date) {
      trace?.end({ output: { error: 'Missing required fields' } });
      await opik?.flush();
      return errorResponse('Missing required fields: userId, date', 400);
    }

    trace?.update({ input: { userId, date, duelId } });

    const fetchSpan = trace?.span({
      name: 'fetch-metrics',
      input: { userId, date, duelId },
    });

    const { data: userMetric, error: userError } = await supabase
      .from('daily_metrics')
      .select('*')
      .eq('user_id', userId)
      .eq('date_local', date)
      .single();

    if (userError || !userMetric) {
      fetchSpan?.end({ output: { error: 'User metric not found' } });
      trace?.end({ output: { error: 'No metrics found' } });
      await opik?.flush();
      return errorResponse('No metrics found for this date', 404);
    }

    let opponentMetric: DailyMetric | undefined;
    if (duelId) {
      const { data: duel } = await supabase
        .from('duels')
        .select('member_a, member_b')
        .eq('id', duelId)
        .single();

      if (duel) {
        const opponentId = duel.member_a === userId ? duel.member_b : duel.member_a;
        const { data: opMetric } = await supabase
          .from('daily_metrics')
          .select('*')
          .eq('user_id', opponentId)
          .eq('date_local', date)
          .single();

        if (opMetric) {
          opponentMetric = opMetric as DailyMetric;
        }
      }
    }

    fetchSpan?.end({
      output: {
        userMetricFound: true,
        opponentMetricFound: !!opponentMetric,
      },
    });

    const prompt = buildPrompt(userMetric, opponentMetric);

    const generationSpan = trace?.span({
      name: 'claude-generation',
      input: {
        promptLength: prompt.length,
        hasDuelContext: !!opponentMetric,
      },
    });

    const { text: recap, usage } = await generateCompletion(anthropic, prompt, {
      maxTokens: 500,
      systemPrompt: 'You are a friendly, motivational health coach who provides personalized daily health recaps.',
    });

    generationSpan?.end({
      output: { recapLength: recap.length },
      usage: {
        input_tokens: usage.inputTokens,
        output_tokens: usage.outputTokens,
        total_tokens: usage.totalTokens,
      },
    });

    const storeSpan = trace?.span({
      name: 'store-recap',
      input: { duelId, date },
    });

    let stored = false;
    if (duelId) {
      const { error: insertError } = await supabase.from('recaps').upsert(
        {
          duel_id: duelId,
          date_local: date,
          recap_text: recap,
          model_version: 'claude-sonnet-4-5-20250514',
          opik_trace_id: trace?.id || null,
          input_tokens: usage.inputTokens,
          output_tokens: usage.outputTokens,
        },
        { onConflict: 'duel_id,date_local' }
      );
      stored = !insertError;
      if (insertError) {
        console.error('Error storing recap:', insertError);
      }
    }

    storeSpan?.end({ output: { stored } });

    trace?.end({
      output: { recap, stored },
      usage: {
        input_tokens: usage.inputTokens,
        output_tokens: usage.outputTokens,
        total_tokens: usage.totalTokens,
      },
    });

    await opik?.flush();

    return jsonResponse({
      success: true,
      recap,
      tokens: {
        input: usage.inputTokens,
        output: usage.outputTokens,
        total: usage.totalTokens,
      },
      cost: usage.cost,
      traceId: trace?.id || null,
    });
  } catch (error) {
    console.error('Error generating recap:', error);
    trace?.end({ output: { error: error instanceof Error ? error.message : 'Unknown error' } });
    await opik?.flush();
    return errorResponse(error instanceof Error ? error.message : 'Internal server error');
  }
});
