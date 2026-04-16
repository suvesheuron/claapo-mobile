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
    role?: string;
    companyName?: string;
  };
  project?: {
    id: string;
    title: string;
    shootDates?: string[];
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

export async function getConversations(limit = 100, projectId?: string): Promise<ConversationListItem[]> {
  const qs = new URLSearchParams({ limit: String(limit) });
  if (projectId) qs.set('projectId', projectId);
  const res = await api.get<any>(`/conversations?${qs.toString()}`);
  // Backend may return { items: [...] } or just an array
  const items: any[] = Array.isArray(res) ? res : (res?.items ?? []);
  // Backend returns `otherParticipant` — normalize to `otherUser` for the app
  return items.map((item) => {
    const participant = item.otherUser ?? item.otherParticipant ?? {};
    const profile = participant.profile ?? {};
    const companyName = participant.companyName ?? profile.companyName ?? profile.displayName ?? '';

    return {
      ...item,
      otherUser: {
        id: participant.id ?? 'unknown',
        displayName: participant.displayName ?? profile.displayName ?? 'Unknown',
        avatarUrl: participant.avatarUrl ?? profile.avatarUrl,
        isOnline: participant.isOnline,
        role: participant.role ?? profile.role,
        companyName,
      },
      project: item.project ?? null,
      createdAt: item.createdAt ?? item.lastMessageAt ?? new Date().toISOString(),
    };
  });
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
  type?: 'text' | 'image' | 'file';
  mediaKey?: string;
}

export async function sendMessageToUser(
  userId: string,
  content: string,
  replyToId?: string,
  type?: 'text' | 'image' | 'file',
  mediaKey?: string,
): Promise<Message> {
  const body: SendMessagePayload = { content };
  if (replyToId) body.replyToId = replyToId;
  if (type) body.type = type;
  if (mediaKey) body.mediaKey = mediaKey;
  return api.post<Message>(`/conversations/with/${userId}/messages`, body);
}

export async function sendMessageToProjectConversation(
  conversationId: string,
  content: string,
  replyToId?: string,
  type?: 'text' | 'image' | 'file',
  mediaKey?: string,
): Promise<Message> {
  const body: SendMessagePayload = { content };
  if (replyToId) body.replyToId = replyToId;
  if (type) body.type = type;
  if (mediaKey) body.mediaKey = mediaKey;
  return api.post<Message>(`/conversations/${conversationId}/messages`, body);
}

export async function sendMessageToProjectUser(
  projectId: string,
  userId: string,
  content: string,
  replyToId?: string,
  type?: 'text' | 'image' | 'file',
  mediaKey?: string,
): Promise<Message> {
  const conversation = await createOrGetProjectConversation(projectId, userId);
  return sendMessageToProjectConversation(conversation.id, content, replyToId, type, mediaKey);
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

export async function searchMessages(query: string, conversationId?: string): Promise<Message[]> {
  const params = new URLSearchParams({ q: query });
  if (conversationId) params.set('conversationId', conversationId);
  const res = await api.get<any>(`/messages/search?${params.toString()}`);
  return Array.isArray(res) ? res : (res?.items ?? []);
}

// ─── Date-wise chat messages for a project ──────────────────────────────────

export interface ProjectDayChatMessage {
  id: string;
  content: string | null;
  createdAt: string;
  senderId: string;
  senderLabel: string;
  conversationId: string;
  otherParticipantId?: string;
  otherParticipantName?: string;
}

export async function getProjectDayMessages(
  projectId: string,
  dateIso: string,
  limit = 100,
): Promise<{ items: ProjectDayChatMessage[]; meta?: { total?: number; page?: number; limit?: number; pages?: number } }> {
  const dayStart = new Date(`${dateIso}T00:00:00`);
  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);
  const startIso = dayStart.toISOString();
  const endIso = dayEnd.toISOString();
  const res = await api.get<{ items: any[]; meta?: any }>(
    `/conversations/project/${projectId}/messages/by-date?start=${encodeURIComponent(startIso)}&end=${encodeURIComponent(endIso)}&page=1&limit=${limit}`,
  );
  
  // Normalize the response to include otherParticipantName from backend
  const items = (res.items ?? []).map((m) => ({
    id: m.id,
    content: m.content,
    createdAt: m.createdAt,
    senderId: m.sender?.id ?? m.senderId,
    senderLabel: m.sender?.displayName ?? m.senderLabel ?? '—',
    conversationId: m.conversationId,
    otherParticipantId: m.otherParticipantId,
    otherParticipantName: m.otherParticipant?.displayName,
  }));
  
  return { items, meta: res.meta };
}
