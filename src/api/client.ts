import { getSupabaseClient } from '@/lib/supabase';
import { ApiError } from '@/lib/errors';
import { createLogger } from '@/lib/logger';
import type { ApiResponse, RequestConfig } from '@/types';

const logger = createLogger('ApiClient');

// ─── API Client ───────────────────────────────────────────────────────────
// Handles all HTTP communication with Supabase Edge Functions.
// Automatically attaches the Supabase auth token to every request.

export class ApiClient {
  private readonly baseUrl: string;
  private readonly defaultTimeout: number;

  constructor(baseUrl: string, defaultTimeout = 30_000) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.defaultTimeout = defaultTimeout;
  }

  // ── JSON Request ──────────────────────────────────────────────────────────

  async request<T>(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    path: string,
    body?: unknown,
    config: RequestConfig = {}
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseUrl}${path}`;
    const token = await this._getAuthToken();
    const controller = new AbortController();

    const timeout = setTimeout(() => {
      controller.abort();
    }, config.timeout ?? this.defaultTimeout);

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...config.headers,
    };

    try {
      logger.debug(`${method} ${path}`);

      const response = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: config.signal ?? controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        throw new ApiError(
          errorBody.message ?? `HTTP ${response.status}`,
          path,
          response.status
        );
      }

      const data = await response.json();
      return { success: true, data };
    } catch (error) {
      clearTimeout(timeout);

      if (error instanceof ApiError) throw error;

      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new ApiError(`Request timeout after ${this.defaultTimeout}ms`, path, 408);
      }

      logger.error(`Request failed: ${method} ${path}`, error);
      throw new ApiError(
        error instanceof Error ? error.message : 'Network error',
        path,
        0
      );
    }
  }

  // ── Streaming Request ─────────────────────────────────────────────────────
  // Returns a ReadableStream for SSE-based streaming chat responses.

  async stream(
    path: string,
    body: unknown,
    config: RequestConfig = {}
  ): Promise<ReadableStream<Uint8Array>> {
    const url = `${this.baseUrl}${path}`;
    const token = await this._getAuthToken();

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...config.headers,
    };

    logger.debug(`Streaming POST ${path}`);

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: config.signal,
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      throw new ApiError(errorBody.message ?? `HTTP ${response.status}`, path, response.status);
    }

    if (!response.body) {
      throw new ApiError('Response body is null', path, 500);
    }

    return response.body;
  }

  // ── Convenience Methods ────────────────────────────────────────────────────

  get<T>(path: string, config?: RequestConfig) {
    return this.request<T>('GET', path, undefined, config);
  }

  post<T>(path: string, body?: unknown, config?: RequestConfig) {
    return this.request<T>('POST', path, body, config);
  }

  patch<T>(path: string, body?: unknown, config?: RequestConfig) {
    return this.request<T>('PATCH', path, body, config);
  }

  delete<T>(path: string, config?: RequestConfig) {
    return this.request<T>('DELETE', path, undefined, config);
  }

  // ── Auth Token ────────────────────────────────────────────────────────────

  private async _getAuthToken(): Promise<string | null> {
    try {
      const db = getSupabaseClient();
      const { data } = await db.auth.getSession();
      return data.session?.access_token ?? null;
    } catch {
      return null;
    }
  }
}

// ─── Singleton ─────────────────────────────────────────────────────────────
// Created lazily so config is available at first use.

let _apiClient: ApiClient | null = null;

export function initApiClient(baseUrl: string, timeoutMs: number): ApiClient {
  _apiClient = new ApiClient(baseUrl, timeoutMs);
  return _apiClient;
}

export function getApiClient(): ApiClient {
  if (!_apiClient) {
    throw new Error(
      '[ApiClient] Not initialized. Call initApiClient() from your app bootstrap before using getApiClient().'
    );
  }
  return _apiClient;
}
