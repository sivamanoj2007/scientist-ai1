// ─── Edge Function Logger ─────────────────────────────────────────────────
// Lightweight structured logger for Deno Edge Functions.
// Outputs JSON lines for log ingestion.

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  level: LogLevel;
  message: string;
  function: string;
  timestamp: string;
  data?: Record<string, unknown>;
}

export function createLogger(functionName: string) {
  return {
    debug(message: string, data?: Record<string, unknown>) {
      log('debug', functionName, message, data);
    },
    info(message: string, data?: Record<string, unknown>) {
      log('info', functionName, message, data);
    },
    warn(message: string, data?: Record<string, unknown>) {
      log('warn', functionName, message, data);
    },
    error(message: string, error?: unknown, data?: Record<string, unknown>) {
      const errorData = error instanceof Error
        ? { error_name: error.name, error_message: error.message }
        : {};
      log('error', functionName, message, { ...data, ...errorData });
    },
  };
}

function log(
  level: LogLevel,
  fn: string,
  message: string,
  data?: Record<string, unknown>
): void {
  const entry: LogEntry = {
    level,
    message,
    function: fn,
    timestamp: new Date().toISOString(),
    ...(data ? { data } : {}),
  };
  console.log(JSON.stringify(entry));
}
