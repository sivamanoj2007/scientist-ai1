// ─── Structured Logger ────────────────────────────────────────────────────
// Lightweight logger that outputs structured JSON in production
// and readable colored output in development.
// Uses console under the hood — no external dependency required.

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  level: LogLevel;
  message: string;
  module: string;
  timestamp: string;
  data?: Record<string, unknown>;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}

const LOG_LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const isDevelopment = (import.meta.env as Record<string, unknown>).DEV as boolean;
const minLevel: LogLevel = isDevelopment ? 'debug' : 'info';

function shouldLog(level: LogLevel): boolean {
  return LOG_LEVEL_PRIORITY[level] >= LOG_LEVEL_PRIORITY[minLevel];
}

function formatDev(entry: LogEntry): string {
  const prefix = `[${entry.module}]`;
  const ts = new Date(entry.timestamp).toLocaleTimeString();
  return `${ts} ${prefix} ${entry.message}`;
}

function writeLog(entry: LogEntry): void {
  if (!shouldLog(entry.level)) return;

  if (isDevelopment) {
    const formatted = formatDev(entry);
    const fn = entry.level === 'error' ? console.error
      : entry.level === 'warn' ? console.warn
      : entry.level === 'debug' ? console.debug
      : console.info;

    if (entry.data || entry.error) {
      fn(formatted, entry.data ?? entry.error);
    } else {
      fn(formatted);
    }
  } else {
    // Structured JSON for production log ingestion
    console.log(JSON.stringify(entry));
  }
}

// ─── Logger Factory ────────────────────────────────────────────────────────
// Creates a scoped logger for a specific module.

export interface Logger {
  debug(message: string, data?: Record<string, unknown>): void;
  info(message: string, data?: Record<string, unknown>): void;
  warn(message: string, data?: Record<string, unknown>): void;
  error(message: string, error?: unknown, data?: Record<string, unknown>): void;
}

export function createLogger(module: string): Logger {
  function buildEntry(
    level: LogLevel,
    message: string,
    data?: Record<string, unknown>,
    error?: unknown
  ): LogEntry {
    const entry: LogEntry = {
      level,
      message,
      module,
      timestamp: new Date().toISOString(),
    };
    if (data) entry.data = data;
    if (error instanceof Error) {
      entry.error = {
        name: error.name,
        message: error.message,
        stack: error.stack,
      };
    }
    return entry;
  }

  return {
    debug(message, data) {
      writeLog(buildEntry('debug', message, data));
    },
    info(message, data) {
      writeLog(buildEntry('info', message, data));
    },
    warn(message, data) {
      writeLog(buildEntry('warn', message, data));
    },
    error(message, error, data) {
      writeLog(buildEntry('error', message, data, error));
    },
  };
}
