import { api } from '../client';
import { BookingRequest } from '../../types/models';

export interface LockBookingPayload {
  shootDates?: string[];
  shootLocations?: string[];
}

export interface LockAllProjectBookingsResponse {
  lockedCount: number;
  bookings: BookingRequest[];
}

function extractItems(res: any): BookingRequest[] {
  if (Array.isArray(res)) return res;
  if (res?.items && Array.isArray(res.items)) return res.items;
  return [];
}

export async function getIncomingBookings() {
  const res = await api.get<any>('/bookings/incoming');
  return extractItems(res);
}

export async function getOutgoingBookings() {
  const res = await api.get<any>('/bookings/outgoing');
  return extractItems(res);
}

export async function getPastBookings() {
  const res = await api.get<any>('/bookings/past');
  return extractItems(res);
}

export async function getCancelRequests() {
  const res = await api.get<any>('/bookings/cancel-requests');
  return extractItems(res);
}

export async function acceptBooking(id: string) {
  return api.patch<BookingRequest>(`/bookings/${id}/accept`);
}

export async function declineBooking(id: string) {
  return api.patch<BookingRequest>(`/bookings/${id}/decline`);
}

export async function counterOffer(
  id: string,
  counterRate: number,
  counterMessage?: string,
) {
  return api.patch<BookingRequest>(`/bookings/${id}/counter`, {
    counterRate,
    counterMessage,
  });
}

export async function lockBooking(id: string, payload?: LockBookingPayload) {
  return api.patch<BookingRequest>(`/bookings/${id}/lock`, payload);
}

export async function lockAllProjectBookings(projectId: string, payload?: LockBookingPayload) {
  return api.post<LockAllProjectBookingsResponse>(`/bookings/project/${projectId}/lock-all`, payload);
}

export async function cancelBooking(id: string, reason?: string) {
  return api.patch<BookingRequest>(`/bookings/${id}/cancel`, { reason });
}

export async function requestCancellation(id: string, reason?: string) {
  return api.patch<BookingRequest>(`/bookings/${id}/request-cancel`, {
    reason,
  });
}

export async function acceptCancellation(id: string) {
  return api.patch<BookingRequest>(`/bookings/${id}/accept-cancel`);
}

export async function denyCancellation(id: string) {
  return api.patch<BookingRequest>(`/bookings/${id}/deny-cancel`);
}
