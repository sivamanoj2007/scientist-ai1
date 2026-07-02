// ─── Application Error Hierarchy ──────────────────────────────────────────
// All custom errors extend AppError to allow unified catch handling.

type CaptureStackTrace = (targetObject: object, constructorOpt?: new (...args: unknown[]) => Error) => void;

type ErrorWithCaptureStackTrace = Error & {
  captureStackTrace?: CaptureStackTrace;
};

export class AppError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly details?: Record<string, unknown>;
  public readonly isOperational: boolean;

  constructor(
    message: string,
    code: string,
    statusCode = 500,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;

    // Maintains proper stack trace in V8
    const captureStackTrace = (Error as unknown as ErrorWithCaptureStackTrace).captureStackTrace;
    if (captureStackTrace) {
      captureStackTrace(this, this.constructor);
    }
  }

  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      statusCode: this.statusCode,
      details: this.details,
    };
  }
}

// ─── Domain Errors ────────────────────────────────────────────────────────

export class ValidationError extends AppError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'VALIDATION_ERROR', 400, details);
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string, id?: string) {
    super(
      id ? `${resource} with id "${id}" not found` : `${resource} not found`,
      'NOT_FOUND',
      404
    );
    this.name = 'NotFoundError';
  }
}

export class AuthenticationError extends AppError {
  constructor(message = 'Authentication required') {
    super(message, 'AUTHENTICATION_REQUIRED', 401);
    this.name = 'AuthenticationError';
  }
}

export class AuthorizationError extends AppError {
  constructor(message = 'Access denied') {
    super(message, 'AUTHORIZATION_DENIED', 403);
    this.name = 'AuthorizationError';
  }
}

export class ApiError extends AppError {
  public readonly endpoint: string;

  constructor(message: string, endpoint: string, statusCode = 500) {
    super(message, 'API_ERROR', statusCode, { endpoint });
    this.name = 'ApiError';
    this.endpoint = endpoint;
  }
}

export class HindsightError extends AppError {
  public readonly operation: string;

  constructor(message: string, operation: string, details?: Record<string, unknown>) {
    super(message, 'HINDSIGHT_ERROR', 502, { operation, ...details });
    this.name = 'HindsightError';
    this.operation = operation;
  }
}

export class MemoryOrchestratorError extends AppError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'ORCHESTRATOR_ERROR', 500, details);
    this.name = 'MemoryOrchestratorError';
  }
}

export class DatabaseError extends AppError {
  constructor(message: string, operation?: string) {
    super(message, 'DATABASE_ERROR', 500, { operation });
    this.name = 'DatabaseError';
  }
}

// ─── Error Utilities ───────────────────────────────────────────────────────

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

export function toAppError(error: unknown): AppError {
  if (isAppError(error)) return error;
  if (error instanceof Error) {
    return new AppError(error.message, 'UNKNOWN_ERROR', 500);
  }
  return new AppError(
    typeof error === 'string' ? error : 'An unexpected error occurred',
    'UNKNOWN_ERROR',
    500
  );
}

// Extracts a user-facing error message safe to display in the UI
export function getUserMessage(error: unknown): string {
  if (isAppError(error) && error.isOperational) {
    return error.message;
  }
  return 'An unexpected error occurred. Please try again.';
}
