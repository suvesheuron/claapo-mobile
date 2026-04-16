/**
 * Network connectivity utilities for React Native.
 * Checks if the device has internet access and if the backend is reachable.
 */

/**
 * Check if the device has internet connectivity.
 * Returns true if connected to WiFi or cellular data.
 */
export async function hasInternetConnection(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    const response = await fetch('https://clients3.google.com/generate_204', {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Check if the backend server is reachable.
 * Performs a lightweight GET request to the health endpoint.
 */
export async function isBackendReachable(baseUrl: string): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout

    const response = await fetch(`${baseUrl.replace('/v1', '')}/health`, {
      method: 'GET',
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Get network status as a human-readable string.
 */
export async function getNetworkStatus(): Promise<{
  connected: boolean;
  type: string | null;
  backendReachable: boolean;
}> {
  try {
    const connected = await hasInternetConnection();

    // Extract base URL from app config
    const Constants = require('expo-constants');
    const baseUrl = Constants.expoConfig?.extra?.apiBaseUrl ?? 'http://localhost:3000/v1';
    const backendReachable = connected ? await isBackendReachable(baseUrl) : false;

    return {
      connected,
      type: connected ? 'unknown' : null,
      backendReachable,
    };
  } catch {
    return {
      connected: false,
      type: null,
      backendReachable: false,
    };
  }
}
