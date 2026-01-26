import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const OPIK_API_BASE = 'https://www.comet.com/opik/api/v1/private';

// UUIDv7 generator - Opik requires UUIDv7 format
function generateUUIDv7(): string {
  const timestamp = Date.now();
  const randomBytes = new Uint8Array(10);
  crypto.getRandomValues(randomBytes);

  const timestampHex = timestamp.toString(16).padStart(12, '0');
  const byte6 = 0x70 | (randomBytes[0] & 0x0f);
  const byte7 = randomBytes[1];
  const byte8 = 0x80 | (randomBytes[2] & 0x3f);
  const byte9 = randomBytes[3];

  const hex = (n: number) => n.toString(16).padStart(2, '0');

  return [
    timestampHex.slice(0, 8),
    timestampHex.slice(8, 12),
    hex(byte6) + hex(byte7),
    hex(byte8) + hex(byte9),
    hex(randomBytes[4]) + hex(randomBytes[5]) + hex(randomBytes[6]) + hex(randomBytes[7]) + hex(randomBytes[8]) + hex(randomBytes[9]),
  ].join('-');
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      },
    });
  }

  const opikApiKey = Deno.env.get('OPIK_API_KEY');
  const opikWorkspace = Deno.env.get('OPIK_WORKSPACE');

  if (!opikApiKey || !opikWorkspace) {
    return new Response(JSON.stringify({
      error: 'Missing OPIK_API_KEY or OPIK_WORKSPACE',
      hasApiKey: !!opikApiKey,
      hasWorkspace: !!opikWorkspace,
    }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const traceId = generateUUIDv7();
  const now = new Date().toISOString();

  const trace = {
    id: traceId,
    project_name: 'valencia-health',
    name: 'opik-test-trace',
    start_time: now,
    end_time: now,
    input: { test: 'hello' },
    output: { result: 'world' },
    metadata: { source: 'test-function' },
  };

  const headers = {
    'Content-Type': 'application/json',
    'Comet-Workspace': opikWorkspace,
    'authorization': opikApiKey,
  };

  console.log('Testing Opik API...');
  console.log('URL:', `${OPIK_API_BASE}/traces/batch`);
  console.log('Workspace:', opikWorkspace);
  console.log('API Key (first 8 chars):', opikApiKey.substring(0, 8) + '...');
  console.log('Trace:', JSON.stringify(trace, null, 2));

  try {
    const response = await fetch(`${OPIK_API_BASE}/traces/batch`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ traces: [trace] }),
    });

    const responseText = await response.text();

    console.log('Response status:', response.status);
    console.log('Response headers:', JSON.stringify(Object.fromEntries(response.headers.entries()), null, 2));
    console.log('Response body:', responseText || '(empty)');

    return new Response(JSON.stringify({
      success: response.ok || response.status === 204,
      status: response.status,
      statusText: response.statusText,
      responseBody: responseText || '(empty - 204 means success)',
      traceId,
      workspace: opikWorkspace,
      apiKeyPrefix: opikApiKey.substring(0, 8) + '...',
    }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Fetch error:', error);
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : 'Unknown error',
      traceId,
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
