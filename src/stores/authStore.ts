/**
 * Auth store — Zustand port of the web AuthContext.
 *
 * Manages the full authentication lifecycle:
 *  - login()           POST /auth/login -> store tokens -> decode user from JWT
 *  - logout()          POST /auth/logout (revokes refresh token) -> clear state
 *  - refreshTokens()   POST /auth/refresh -> rotate refresh token -> update access token
 *  - hydrateFromStorage()  On app start, reads refresh token from SecureStore and re-hydrates
 *  - setSession()      Directly hydrate from an already-obtained token pair (OTP verify flow)
 *
 * Token storage:
 *  - accessToken  -> Zustand state only (memory). Never written to disk.
 *  - refreshToken -> expo-secure-store (encrypted on device).
 */

import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { api, setAccessToken, setRefreshFunction, ApiException } from '../api/client';
import type { AuthUser, UserRole } from '../types/models';

// ─── Types ───────────────────────────────────────────────────────────────────

interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  mainUserId?: string | null;
  exp: number;
  iat: number;
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshTokens: () => Promise<string | null>;
  hydrateFromStorage: () => Promise<void>;
  setSession: (accessToken: string, refreshToken: string) => void;
  clearError: () => void;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const STORAGE_KEY = 'claapo_rt';

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Decode a JWT without verifying the signature.
 * The server still verifies it — this is just for reading the payload on the client.
 */
function decodeJwt(token: string): JwtPayload | null {
  try {
    const [, payload] = token.split('.');
    // React Native provides atob via the Hermes engine (or polyfill)
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}

function userFromJwt(token: string): AuthUser | null {
  const payload = decodeJwt(token);
  if (!payload) return null;
  return {
    id: payload.sub,
    email: payload.email,
    role: payload.role,
    mainUserId: payload.mainUserId ?? null,
  };
}

// ─── Store ───────────────────────────────────────────────────────────────────

export const useAuthStore = create<AuthState>((set, get) => {
  // ── refresh tokens ──────────────────────────────────────────────────────

  const refreshTokens = async (): Promise<string | null> => {
    let stored: string | null = null;
    try {
      stored = await SecureStore.getItemAsync(STORAGE_KEY);
    } catch {
      // SecureStore may fail on certain devices — treat as no token
    }

    if (!stored) return null;

    try {
      const res = await api.post<TokenResponse>('/auth/refresh', {
        refreshToken: stored,
      });

      await SecureStore.setItemAsync(STORAGE_KEY, res.refreshToken);
      const decoded = userFromJwt(res.accessToken);

      // Propagate immediately so api calls right after this work correctly
      setAccessToken(res.accessToken);
      set({
        accessToken: res.accessToken,
        user: decoded,
        isAuthenticated: !!decoded,
      });

      return res.accessToken;
    } catch {
      await SecureStore.deleteItemAsync(STORAGE_KEY).catch(() => {});
      setAccessToken(null);
      set({
        accessToken: null,
        user: null,
        isAuthenticated: false,
      });
      return null;
    }
  };

  // Register the refresh function with the api module so 401s trigger refresh
  setRefreshFunction(refreshTokens);

  return {
    user: null,
    accessToken: null,
    isAuthenticated: false,
    isLoading: true,
    error: null,

    // ── login ───────────────────────────────────────────────────────────────

    login: async (email: string, password: string): Promise<void> => {
      set({ error: null });
      try {
        const res = await api.post<TokenResponse>('/auth/login', {
          email,
          password,
        });

        await SecureStore.setItemAsync(STORAGE_KEY, res.refreshToken);

        // Propagate immediately before any chained api calls
        setAccessToken(res.accessToken);
        const decoded = userFromJwt(res.accessToken);

        set({
          accessToken: res.accessToken,
          user: decoded,
          isAuthenticated: !!decoded,
          error: null,
        });
      } catch (err) {
        const message =
          err instanceof ApiException
            ? err.payload.message
            : 'Login failed. Please try again.';
        set({ error: message });
        throw err;
      }
    },

    // ── logout ──────────────────────────────────────────────────────────────

    logout: async (): Promise<void> => {
      let stored: string | null = null;
      try {
        stored = await SecureStore.getItemAsync(STORAGE_KEY);
      } catch {
        // ignore
      }

      try {
        if (stored && get().accessToken) {
          await api.post('/auth/logout', { refreshToken: stored });
        }
      } catch {
        // Ignore server-side logout errors
      } finally {
        await SecureStore.deleteItemAsync(STORAGE_KEY).catch(() => {});
        setAccessToken(null);
        set({
          accessToken: null,
          user: null,
          isAuthenticated: false,
          error: null,
        });
      }
    },

    // ── refresh ─────────────────────────────────────────────────────────────

    refreshTokens,

    // ── hydrate from storage (called on app start) ──────────────────────────

    hydrateFromStorage: async (): Promise<void> => {
      set({ isLoading: true });

      let stored: string | null = null;
      try {
        stored = await SecureStore.getItemAsync(STORAGE_KEY);
      } catch {
        // SecureStore may fail — treat as no token
      }

      if (!stored) {
        set({ isLoading: false });
        return;
      }

      // Timeout so we don't hang forever if backend is unreachable
      const HYDRATE_TIMEOUT_MS = 10000; // Increased to 10 seconds for production
      try {
        await Promise.race([
          refreshTokens(),
          new Promise<null>((_, reject) =>
            setTimeout(() => reject(new Error('Hydrate timeout')), HYDRATE_TIMEOUT_MS),
          ),
        ]);
      } catch (error: any) {
        // Timeout or refresh failed — show login screen
        // Clear invalid tokens to prevent infinite retry loops
        if (error?.message === 'Hydrate timeout' || error?.status === 0) {
          await SecureStore.deleteItemAsync(STORAGE_KEY).catch(() => {});
          setAccessToken(null);
          set({
            accessToken: null,
            user: null,
            isAuthenticated: false,
            error: null,
          });
        }
      } finally {
        set({ isLoading: false });
      }
    },

    // ── setSession (for OTP verify flow) ────────────────────────────────────

    setSession: (newAccessToken: string, newRefreshToken: string): void => {
      SecureStore.setItemAsync(STORAGE_KEY, newRefreshToken).catch(() => {});

      // Immediately update the api module-level variable
      setAccessToken(newAccessToken);
      const decoded = userFromJwt(newAccessToken);

      set({
        accessToken: newAccessToken,
        user: decoded,
        isAuthenticated: !!decoded,
      });
    },

    // ── clearError ──────────────────────────────────────────────────────────

    clearError: (): void => {
      set({ error: null });
    },
  };
});
