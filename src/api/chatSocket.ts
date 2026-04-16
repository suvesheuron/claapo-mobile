import { io, type Socket } from 'socket.io-client';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { useAuthStore } from '../stores/authStore';

let socket: Socket | null = null;

function getSocketBaseUrl(): string {
  const configuredUrl = Constants.expoConfig?.extra?.apiBaseUrl as string | undefined;
  const rawUrl = configuredUrl ?? (() => {
    const debuggerHost =
      Constants.expoGoConfig?.debuggerHost ??
      (Constants as any).manifest?.debuggerHost;
    if (debuggerHost) {
      const host = debuggerHost.split(':')[0];
      return `http://${host}:3000`;
    }
    return Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000';
  })();

  return rawUrl.replace(/\/v1\/?$/, '');
}

export function getChatSocket(): Socket | null {
  return socket;
}

export function ensureChatSocket(): Socket | null {
  if (socket) return socket;
  const token = useAuthStore.getState().accessToken;
  if (!token) return null;

  socket = io(getSocketBaseUrl(), {
    transports: ['websocket', 'polling'],
    autoConnect: true,
    auth: { token: `Bearer ${token}` },
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
  });
  return socket;
}

export function disconnectChatSocket() {
  if (!socket) return;
  socket.disconnect();
  socket = null;
}

export function joinConversationRoom(conversationId: string, projectId?: string) {
  const s = ensureChatSocket();
  if (!s) return;
  s.emit('chat:join', { conversationId, projectId });
}

export function leaveConversationRoom(conversationId: string, projectId?: string) {
  if (!socket) return;
  socket.emit('chat:leave', { conversationId, projectId });
}
