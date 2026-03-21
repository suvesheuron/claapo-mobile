import { api } from '../client';
import type { Notification } from '../../types/models';

export async function getNotifications(): Promise<Notification[]> {
  const res = await api.get<{ items: Notification[]; meta: Record<string, unknown> }>('/notifications');
  return res.items;
}

export async function markNotificationRead(id: string): Promise<void> {
  return api.patch<void>(`/notifications/${id}/read`);
}

export async function markAllRead(): Promise<void> {
  return api.patch<void>('/notifications/read-all');
}
