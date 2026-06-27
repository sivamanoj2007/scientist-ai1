// ─── CORS Headers ─────────────────────────────────────────────────────────
// Applied to every Edge Function response.
// Uses wildcard origin to support all deployment environments.

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-session-id',
  'Access-Control-Max-Age': '86400',
};

export function getCorsHeaders(_req?: Request): Record<string, string> {
  return CORS_HEADERS;
}

export function handlePreflight(req: Request): Response | null {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  return null;
}
