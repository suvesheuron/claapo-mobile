/**
 * Central HTTP client for the Claapo backend (NestJS, /v1 prefix).
 *
 * React Native port of the web api.ts. Key differences:
 * - Base URL defaults to http://10.0.2.2:3000/v1 for Android emulator
 * - Uses expo-secure-store for refresh token persistence
 * - Same pattern: module-level accessToken, automatic 401 refresh retry
 */

import { Platform } from 'react-native';
import Constants from 'expo-constants';

/**
 * Determine the backend base URL.
 *
 * Priority:
 * 1. If running on a physical device (Expo Go or dev build), use the same
 *    host that Expo is serving from (available via Constants.expoGoConfig or
 *    Constants.manifest). This ensures it works over WiFi automatically.
 * 2. Android emulator -> 10.0.2.2 (maps to host's localhost).
 * 3. iOS simulator  -> localhost.
 */
function getBaseUrl(): string {
  // 1. Check app.json extra config for explicit API URL
  const configuredUrl = Constants.expoConfig?.extra?.apiBaseUrl;
  if (configuredUrl) {
    return configuredUrl;
  }

  // 2. Physical device via Expo Go / dev client: derive host from dev server
  const debuggerHost =
    Constants.expoGoConfig?.debuggerHost ??
    (Constants as any).manifest?.debuggerHost;

  if (debuggerHost) {
    const host = debuggerHost.split(':')[0]; // strip port
    return `http://${host}:3000/v1`;
  }

  // 3. Fallback for emulators / simulators
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:3000/v1';
  }
  return 'http://localhost:3000/v1';
}

const BASE_URL: string = getBaseUrl();

// ─── Error types ────────────────────────────────────────────────────────────

export interface ApiErrorPayload {
  code: number;
  message: string;
  details?: string[];
}

export class ApiException extends Error {
  public readonly status: number;
  public readonly payload: ApiErrorPayload;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message);
    this.name = 'ApiException';
    this.status = status;
    this.payload = payload;
  }
}

// ─── Module-level token state (injected by authStore) ────────────────────────

let _accessToken: string | null = null;
let _refreshFn: (() => Promise<string | null>) | null = null;

/** Called by authStore whenever the access token changes. */
export function setAccessToken(token: string | null): void {
  _accessToken = token;
}

/**
 * Called by authStore once on initialization.
 * The registered function must call POST /auth/refresh, persist the new
 * refresh token, update its own state, and return the new access token
 * (or null on failure).
 */
export function setRefreshFunction(fn: () => Promise<string | null>): void {
  _refreshFn = fn;
}

// ─── Internal helpers ────────────────────────────────────────────────────────

async function extractError(res: Response): Promise<ApiException> {
  try {
    const body = await res.json();
    const payload: ApiErrorPayload = body?.error ?? {
      code: res.status,
      message: res.statusText || 'An unexpected error occurred.',
    };
    return new ApiException(res.status, payload);
  } catch {
    return new ApiException(res.status, {
      code: res.status,
      message: res.statusText || 'An unexpected error occurred.',
    });
  }
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  isRetry = false,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (_accessToken) {
    headers['Authorization'] = `Bearer ${_accessToken}`;
  }

  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    // Transparent token refresh — attempt once on 401
    if (res.status === 401 && !isRetry && _refreshFn) {
      const newToken = await _refreshFn();
      if (newToken) {
        return request<T>(method, path, body, true);
      }
    }

    if (!res.ok) {
      throw await extractError(res);
    }

    // 204 No Content (logout, mark-read, etc.) — return empty object
    const text = await res.text();
    return (text ? JSON.parse(text) : {}) as T;
  } catch (error) {
    // Handle network errors (offline, timeout, CORS, etc.)
    if (error instanceof TypeError && error.message === 'Network request failed') {
      throw new ApiException(0, {
        code: 0,
        message: 'Network error. Please check your internet connection and try again.',
      });
    }
    // Re-throw if it's already an ApiException
    if (error instanceof ApiException) {
      throw error;
    }
    // Handle other errors
    throw new ApiException(0, {
      code: 0,
      message: error instanceof Error ? error.message : 'An unexpected error occurred.',
    });
  }
}

// ─── Public API ──────────────────────────────────────────────────────────────

export const api = {
  get: <T>(path: string): Promise<T> => request<T>('GET', path),
  post: <T>(path: string, body?: unknown): Promise<T> =>
    request<T>('POST', path, body),
  patch: <T>(path: string, body?: unknown): Promise<T> =>
    request<T>('PATCH', path, body),
  put: <T>(path: string, body?: unknown): Promise<T> =>
    request<T>('PUT', path, body),
  delete: <T>(path: string): Promise<T> => request<T>('DELETE', path),
};
