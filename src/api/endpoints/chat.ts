import { api } from '../client';
import type { Conversation, Message } from '../../types/models';

// ─── Conversation list ──────────────────────────────────────────────────────

export interface ConversationListItem {
  id: string;
  otherUser: {
    id: string;
    displayName: string;
    avatarUrl?: string | null;
    isOnline?: boolean;
  };
  project?: {
    id: string;
    title: string;
  } | null;
  lastMessage?: {
    id: string;
    content?: string | null;
    type: string;
    senderId: string;
    createdAt: string;
  } | null;
  unreadCount: number;
  lastMessageAt?: string | null;
  createdAt: string;
}

export async function getConversations(limit = 100): Promise<ConversationListItem[]> {
  const res = await api.get<any>(`/conversations?limit=${limit}`);
  // Backend may return { items: [...] } or just an array
  const items: any[] = Array.isArray(res) ? res : (res?.items ?? []);
  // Backend returns `otherParticipant` — normalize to `otherUser` for the app
  return items.map((item) => ({
    ...item,
    otherUser: item.otherUser ?? item.otherParticipant ?? {
      id: 'unknown',
      displayName: 'Unknown',
    },
    project: item.project ?? null,
    createdAt: item.createdAt ?? item.lastMessageAt ?? new Date().toISOString(),
  }));
}

// ─── Conversation with a specific user ──────────────────────────────────────

export interface ConversationWithMessages {
  conversation: Conversation;
  messages: Message[];
  otherUser: {
    id: string;
    displayName: string;
    avatarUrl?: string | null;
    isOnline?: boolean;
  };
}

export async function getConversationWithUser(
  userId: string,
  limit = 50,
): Promise<ConversationWithMessages> {
  const res = await api.get<any>(`/conversations/with/${userId}?limit=${limit}`);
  // Backend returns { conversationId, items } — normalize for the app
  return {
    conversation: { id: res.conversationId ?? res.id, ...res },
    messages: res.items ?? res.messages ?? [],
    otherUser: res.otherUser ?? res.otherParticipant ?? {
      id: userId,
      displayName: 'User',
    },
  };
}

// ─── Project-scoped conversation ────────────────────────────────────────────

export async function createOrGetProjectConversation(
  projectId: string,
  otherUserId: string,
): Promise<{ id: string; project?: { title: string } | null }> {
  return api.post<{ id: string; project?: { title: string } | null }>('/conversations', {
    projectId,
    otherUserId,
  });
}

export async function getConversationWithUserForProject(
  userId: string,
  projectId: string,
  limit = 50,
): Promise<ConversationWithMessages> {
  const res = await api.get<any>(`/conversations/with/${userId}?projectId=${encodeURIComponent(projectId)}&limit=${limit}`);
  return {
    conversation: { id: res.conversationId ?? res.id, ...res },
    messages: res.items ?? res.messages ?? [],
    otherUser: res.otherUser ?? res.otherParticipant ?? {
      id: userId,
      displayName: 'User',
    },
  };
}

// ─── Send a message ─────────────────────────────────────────────────────────

export interface SendMessagePayload {
  content: string;
  replyToId?: string;
}

export async function sendMessageToUser(
  userId: string,
  content: string,
  replyToId?: string,
): Promise<Message> {
  const body: SendMessagePayload = { content };
  if (replyToId) body.replyToId = replyToId;
  return api.post<Message>(`/conversations/with/${userId}/messages`, body);
}

export async function sendMessageToProjectConversation(
  conversationId: string,
  content: string,
  replyToId?: string,
): Promise<Message> {
  const body: SendMessagePayload = { content };
  if (replyToId) body.replyToId = replyToId;
  return api.post<Message>(`/conversations/${conversationId}/messages`, body);
}

// ─── Delete message ─────────────────────────────────────────────────────────

export async function deleteMessage(messageId: string): Promise<void> {
  return api.delete<void>(`/conversations/messages/${messageId}`);
}

// ─── Pin / unpin message ────────────────────────────────────────────────────

export async function togglePinMessage(messageId: string): Promise<Message> {
  return api.patch<Message>(`/conversations/messages/${messageId}/pin`);
}

// ─── Forward message ────────────────────────────────────────────────────────

export async function forwardMessage(
  messageId: string,
  targetConversationId: string,
): Promise<Message> {
  return api.post<Message>(`/conversations/messages/${messageId}/forward`, {
    targetConversationId,
  });
}

// ─── Mark conversation as read ──────────────────────────────────────────────

export async function markConversationRead(
  conversationId: string,
): Promise<void> {
  return api.patch<void>(`/conversations/${conversationId}/read`);
}

// ─── Search messages ────────────────────────────────────────────────────────

export async function searchMessages(query: string): Promise<Message[]> {
  return api.get<Message[]>(
    `/messages/search?q=${encodeURIComponent(query)}`,
  );
}

// ─── Date-wise chat messages for a project ──────────────────────────────────

export interface ProjectDayChatMessage {
  id: string;
  content: string | null;
  createdAt: string;
  senderLabel: string;
  conversationId: string;
  otherParticipantId?: string;
}

export async function getProjectDayMessages(
  projectId: string,
  dateIso: string,
  limit = 100,
): Promise<{ items: ProjectDayChatMessage[] }> {
  const dayStart = new Date(`${dateIso}T00:00:00`);
  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);
  const startIso = dayStart.toISOString();
  const endIso = dayEnd.toISOString();
  return api.get<{ items: ProjectDayChatMessage[] }>(
    `/conversations/project/${projectId}/messages/by-date?start=${encodeURIComponent(startIso)}&end=${encodeURIComponent(endIso)}&page=1&limit=${limit}`,
  );
}
