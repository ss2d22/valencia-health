import Anthropic from 'https://esm.sh/@anthropic-ai/sdk@0.71.2';

export const CLAUDE_MODEL = 'claude-sonnet-4-20250514';

// UUIDv7 generator - Opik requires UUIDv7 format for trace/span IDs
// UUIDv7 format: 48-bit timestamp + 4-bit version (7) + 12-bit random + 2-bit variant + 62-bit random
function generateUUIDv7(): string {
  const timestamp = Date.now();

  // Get random bytes
  const randomBytes = new Uint8Array(10);
  crypto.getRandomValues(randomBytes);

  // Build the UUID
  // Bytes 0-5: timestamp (48 bits, big-endian)
  const timestampHex = timestamp.toString(16).padStart(12, '0');

  // Bytes 6-7: version (4 bits = 7) + random (12 bits)
  const byte6 = 0x70 | (randomBytes[0] & 0x0f); // version 7
  const byte7 = randomBytes[1];

  // Bytes 8-9: variant (2 bits = 10) + random (14 bits)
  const byte8 = 0x80 | (randomBytes[2] & 0x3f); // variant 10
  const byte9 = randomBytes[3];

  // Bytes 10-15: random (48 bits)
  const byte10 = randomBytes[4];
  const byte11 = randomBytes[5];
  const byte12 = randomBytes[6];
  const byte13 = randomBytes[7];
  const byte14 = randomBytes[8];
  const byte15 = randomBytes[9];

  // Format as UUID string
  const hex = (n: number) => n.toString(16).padStart(2, '0');

  return [
    timestampHex.slice(0, 8),
    timestampHex.slice(8, 12),
    hex(byte6) + hex(byte7),
    hex(byte8) + hex(byte9),
    hex(byte10) + hex(byte11) + hex(byte12) + hex(byte13) + hex(byte14) + hex(byte15),
  ].join('-');
}
export const INPUT_TOKEN_PRICE_PER_MILLION = 3.0;
export const OUTPUT_TOKEN_PRICE_PER_MILLION = 15.0;

export interface AIConfig {
  anthropicKey: string;
  opikApiKey?: string;
  opikWorkspace?: string;
}

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  cost: {
    input: number;
    output: number;
    total: number;
  };
}

export interface AIResponse {
  text: string;
  usage: TokenUsage;
}

export function createAnthropicClient(apiKey: string): Anthropic {
  return new Anthropic({ apiKey });
}

// Opik REST API client for LLM observability
// Cloud URL: https://www.comet.com/opik/api/v1/private
const OPIK_API_BASE = 'https://www.comet.com/opik/api/v1/private';
const OPIK_PROJECT_NAME = 'valencia-health';

export interface OpikTrace {
  id: string;
  name: string;
  projectName: string;
  startTime: Date;
  endTime?: Date;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  usage?: {
    input_tokens: number;
    output_tokens: number;
    total_tokens: number;
  };
}

export interface OpikSpan {
  id: string;
  traceId: string;
  parentSpanId?: string;
  name: string;
  startTime: Date;
  endTime?: Date;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

export class OpikClient {
  private apiKey: string;
  private workspace: string;
  private pendingTraces: OpikTrace[] = [];
  private pendingSpans: OpikSpan[] = [];

  constructor(apiKey: string, workspace: string) {
    this.apiKey = apiKey;
    this.workspace = workspace;
  }

  private getHeaders(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      'Comet-Workspace': this.workspace,
      'authorization': this.apiKey,
    };
  }

  trace(options: {
    name: string;
    projectName?: string;
    input?: Record<string, unknown>;
    metadata?: Record<string, unknown>;
  }): OpikTraceBuilder {
    const id = generateUUIDv7();
    const trace: OpikTrace = {
      id,
      name: options.name,
      projectName: options.projectName || OPIK_PROJECT_NAME,
      startTime: new Date(),
      input: options.input,
      metadata: options.metadata,
    };
    return new OpikTraceBuilder(this, trace);
  }

  async _submitTrace(trace: OpikTrace): Promise<void> {
    this.pendingTraces.push(trace);
  }

  async _submitSpan(span: OpikSpan): Promise<void> {
    this.pendingSpans.push(span);
  }

  async flush(): Promise<void> {
    const promises: Promise<void>[] = [];

    if (this.pendingTraces.length > 0) {
      const traces = this.pendingTraces.map((t) => ({
        id: t.id,
        project_name: t.projectName,
        name: t.name,
        start_time: t.startTime.toISOString(),
        end_time: t.endTime?.toISOString(),
        input: t.input,
        output: t.output,
        metadata: {
          ...t.metadata,
          ...(t.usage && { usage: t.usage }),
        },
      }));

      const url = `${OPIK_API_BASE}/traces/batch`;
      const body = JSON.stringify({ traces });
      console.log('Opik: Submitting traces to:', url);
      console.log('Opik: Workspace:', this.workspace);
      console.log('Opik: Trace count:', traces.length);
      console.log('Opik: First trace:', JSON.stringify(traces[0], null, 2));

      promises.push(
        fetch(url, {
          method: 'POST',
          headers: this.getHeaders(),
          body,
        })
          .then(async (res) => {
            const responseBody = await res.text();
            console.log('Opik: Response status:', res.status);
            console.log('Opik: Response body:', responseBody || '(empty)');
            if (!res.ok && res.status !== 204) {
              console.error('Opik trace submission failed:', res.status, responseBody);
            } else {
              console.log('Opik trace submitted successfully:', traces.length, 'traces');
            }
          })
          .catch((err) => {
            console.error('Opik trace submission error:', err.message || err);
          })
      );
      this.pendingTraces = [];
    }

    if (this.pendingSpans.length > 0) {
      const spans = this.pendingSpans.map((s) => ({
        id: s.id,
        trace_id: s.traceId,
        parent_span_id: s.parentSpanId,
        name: s.name,
        start_time: s.startTime.toISOString(),
        end_time: s.endTime?.toISOString(),
        input: s.input,
        output: s.output,
        metadata: s.metadata,
      }));

      promises.push(
        fetch(`${OPIK_API_BASE}/spans/batch`, {
          method: 'POST',
          headers: this.getHeaders(),
          body: JSON.stringify({ spans }),
        })
          .then((res) => {
            if (!res.ok) {
              console.error('Opik span submission failed:', res.status);
            }
          })
          .catch((err) => {
            console.error('Opik span submission error:', err);
          })
      );
      this.pendingSpans = [];
    }

    await Promise.all(promises);
  }
}

export class OpikTraceBuilder {
  private client: OpikClient;
  private trace: OpikTrace;
  private spans: OpikSpan[] = [];

  constructor(client: OpikClient, trace: OpikTrace) {
    this.client = client;
    this.trace = trace;
  }

  get id(): string {
    return this.trace.id;
  }

  update(updates: {
    input?: Record<string, unknown>;
    output?: Record<string, unknown>;
    metadata?: Record<string, unknown>;
  }): void {
    if (updates.input) this.trace.input = { ...this.trace.input, ...updates.input };
    if (updates.output) this.trace.output = { ...this.trace.output, ...updates.output };
    if (updates.metadata) this.trace.metadata = { ...this.trace.metadata, ...updates.metadata };
  }

  span(options: {
    name: string;
    input?: Record<string, unknown>;
    parentSpanId?: string;
  }): OpikSpanBuilder {
    const span: OpikSpan = {
      id: generateUUIDv7(),
      traceId: this.trace.id,
      parentSpanId: options.parentSpanId,
      name: options.name,
      startTime: new Date(),
      input: options.input,
    };
    return new OpikSpanBuilder(this, span);
  }

  _addSpan(span: OpikSpan): void {
    this.spans.push(span);
  }

  end(options?: {
    output?: Record<string, unknown>;
    usage?: {
      input_tokens: number;
      output_tokens: number;
      total_tokens: number;
    };
  }): void {
    this.trace.endTime = new Date();
    if (options?.output) this.trace.output = options.output;
    if (options?.usage) this.trace.usage = options.usage;

    this.client._submitTrace(this.trace);
    for (const span of this.spans) {
      this.client._submitSpan(span);
    }
  }
}

export class OpikSpanBuilder {
  private traceBuilder: OpikTraceBuilder;
  private span: OpikSpan;

  constructor(traceBuilder: OpikTraceBuilder, span: OpikSpan) {
    this.traceBuilder = traceBuilder;
    this.span = span;
  }

  end(options?: {
    output?: Record<string, unknown>;
    usage?: {
      input_tokens: number;
      output_tokens: number;
      total_tokens: number;
    };
  }): void {
    this.span.endTime = new Date();
    if (options?.output) this.span.output = options.output;
    if (options?.usage) {
      this.span.metadata = { ...this.span.metadata, usage: options.usage };
    }
    this.traceBuilder._addSpan(this.span);
  }
}

export function createOpikClient(apiKey: string, workspace: string): OpikClient | null {
  if (!apiKey || !workspace) {
    console.log('Opik credentials not provided, tracing disabled');
    return null;
  }
  return new OpikClient(apiKey, workspace);
}

export function calculateTokenCost(inputTokens: number, outputTokens: number): TokenUsage {
  const inputCost = (inputTokens / 1_000_000) * INPUT_TOKEN_PRICE_PER_MILLION;
  const outputCost = (outputTokens / 1_000_000) * OUTPUT_TOKEN_PRICE_PER_MILLION;

  return {
    inputTokens,
    outputTokens,
    totalTokens: inputTokens + outputTokens,
    cost: {
      input: inputCost,
      output: outputCost,
      total: inputCost + outputCost,
    },
  };
}

export async function generateCompletion(
  client: Anthropic,
  prompt: string,
  options: {
    maxTokens?: number;
    systemPrompt?: string;
  } = {}
): Promise<AIResponse> {
  const { maxTokens = 500, systemPrompt } = options;

  const messages: Anthropic.MessageParam[] = [
    { role: 'user', content: prompt },
  ];

  const response = await client.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: maxTokens,
    system: systemPrompt,
    messages,
  });

  const text = response.content[0].type === 'text' ? response.content[0].text : '';
  const usage = calculateTokenCost(response.usage.input_tokens, response.usage.output_tokens);

  return { text, usage };
}

export function corsHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  };
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders(),
    },
  });
}

export function errorResponse(message: string, status = 500): Response {
  return jsonResponse({ error: message }, status);
}

export interface DailyMetric {
  date: string;
  steps: number;
  active_calories_kcal: number;
  total_workout_minutes: number;
  intensity_minutes: number;
  total_sleep_minutes: number;
  sleep_consistency_score: number;
  move_score: number;
  train_score: number;
  recover_score: number;
  vitals_bonus: number;
  total_score: number;
  resting_hr?: number;
  hrv?: number;
  vo2_max?: number;
}

export function formatMetricForPrompt(metric: DailyMetric): string {
  const sleepHours = Math.floor(metric.total_sleep_minutes / 60);
  const sleepMins = metric.total_sleep_minutes % 60;

  let text = `- Date: ${metric.date}
- Steps: ${metric.steps.toLocaleString()}
- Active Calories: ${metric.active_calories_kcal} kcal
- Workout Time: ${metric.total_workout_minutes} minutes (${metric.intensity_minutes} intense)
- Sleep: ${sleepHours}h ${sleepMins}m (consistency: ${metric.sleep_consistency_score}/100)
- Scores: Move ${metric.move_score}, Train ${metric.train_score}, Recover ${metric.recover_score}
- Total Score: ${metric.total_score} points`;

  if (metric.resting_hr || metric.hrv || metric.vo2_max) {
    const vitals: string[] = [];
    if (metric.resting_hr) vitals.push(`Resting HR: ${metric.resting_hr} bpm`);
    if (metric.hrv) vitals.push(`HRV: ${metric.hrv} ms`);
    if (metric.vo2_max) vitals.push(`VO2 Max: ${metric.vo2_max}`);
    text += `\n- Vitals: ${vitals.join(', ')}`;
  }

  return text;
}

export function calculateTrends(metrics: DailyMetric[]): {
  stepsAvg: number;
  stepsTrend: 'up' | 'down' | 'stable';
  caloriesAvg: number;
  caloriesTrend: 'up' | 'down' | 'stable';
  sleepAvg: number;
  sleepTrend: 'up' | 'down' | 'stable';
  scoreAvg: number;
  scoreTrend: 'up' | 'down' | 'stable';
  bestDay: DailyMetric | null;
  worstDay: DailyMetric | null;
} {
  if (metrics.length === 0) {
    return {
      stepsAvg: 0,
      stepsTrend: 'stable',
      caloriesAvg: 0,
      caloriesTrend: 'stable',
      sleepAvg: 0,
      sleepTrend: 'stable',
      scoreAvg: 0,
      scoreTrend: 'stable',
      bestDay: null,
      worstDay: null,
    };
  }

  const sum = (arr: number[]) => arr.reduce((a, b) => a + b, 0);
  const avg = (arr: number[]) => (arr.length > 0 ? sum(arr) / arr.length : 0);

  const getTrend = (values: number[]): 'up' | 'down' | 'stable' => {
    if (values.length < 3) return 'stable';
    const mid = Math.floor(values.length / 2);
    const firstHalf = avg(values.slice(0, mid));
    const secondHalf = avg(values.slice(mid));
    const diff = ((secondHalf - firstHalf) / firstHalf) * 100;
    if (diff > 5) return 'up';
    if (diff < -5) return 'down';
    return 'stable';
  };

  const steps = metrics.map((m) => m.steps);
  const calories = metrics.map((m) => m.active_calories_kcal);
  const sleep = metrics.map((m) => m.total_sleep_minutes);
  const scores = metrics.map((m) => m.total_score);

  const sorted = [...metrics].sort((a, b) => b.total_score - a.total_score);

  return {
    stepsAvg: Math.round(avg(steps)),
    stepsTrend: getTrend(steps),
    caloriesAvg: Math.round(avg(calories)),
    caloriesTrend: getTrend(calories),
    sleepAvg: Math.round(avg(sleep)),
    sleepTrend: getTrend(sleep),
    scoreAvg: Math.round(avg(scores)),
    scoreTrend: getTrend(scores),
    bestDay: sorted[0] || null,
    worstDay: sorted[sorted.length - 1] || null,
  };
}
