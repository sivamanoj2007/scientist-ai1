// ─── Edge Function Error Types ────────────────────────────────────────────

export interface EdgeError {
  code: string;
  message: string;
  statusCode: number;
  details?: Record<string, unknown>;
}

export function errorResponse(
  error: EdgeError,
  corsHeaders: Record<string, string>
): Response {
  return new Response(
    JSON.stringify({ success: false, error }),
    {
      status: error.statusCode,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    }
  );
}

export function validationError(
  message: string,
  corsHeaders: Record<string, string>,
  details?: Record<string, unknown>
): Response {
  return errorResponse(
    { code: 'VALIDATION_ERROR', message, statusCode: 400, details },
    corsHeaders
  );
}

export function unauthorizedError(corsHeaders: Record<string, string>): Response {
  return errorResponse(
    { code: 'AUTHENTICATION_REQUIRED', message: 'Authentication required', statusCode: 401 },
    corsHeaders
  );
}

export function notFoundError(
  resource: string,
  corsHeaders: Record<string, string>
): Response {
  return errorResponse(
    { code: 'NOT_FOUND', message: `${resource} not found`, statusCode: 404 },
    corsHeaders
  );
}

export function serverError(
  message: string,
  corsHeaders: Record<string, string>,
  details?: Record<string, unknown>
): Response {
  return errorResponse(
    { code: 'SERVER_ERROR', message, statusCode: 500, details },
    corsHeaders
  );
}
