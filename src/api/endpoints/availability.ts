import { api } from '../client';
import { AvailabilitySlot } from '../../types/models';

// ─── Query params ────────────────────────────────────────────────────────────

export interface AvailabilityQuery {
  year: number;
  month: number; // 1-12
}

// ─── Bulk update payload ─────────────────────────────────────────────────────

export interface BulkAvailabilityPayload {
  slots: {
    date: string; // YYYY-MM-DD
    status: 'available' | 'blocked';
    notes?: string;
  }[];
}

// ─── Note update payload ─────────────────────────────────────────────────────

export interface AvailabilityNotePayload {
  date: string; // YYYY-MM-DD
  notes: string;
}

// ─── Endpoints ───────────────────────────────────────────────────────────────

/** Get own availability slots for a given month. */
export async function getMyAvailability(query: AvailabilityQuery): Promise<AvailabilitySlot[]> {
  const res = await api.get<any>(
    `/availability/me?year=${query.year}&month=${query.month}`,
  );
  // Legacy fallback: already-normalized array
  if (Array.isArray(res)) return res;
  if (res?.slots && Array.isArray(res.slots)) return res.slots;

  // Backend current shape:
  // { year, month, slots: { "YYYY-MM-DD": "booked|blocked|..." }, slotNotes: { "YYYY-MM-DD": "..." } }
  if (res?.slots && typeof res.slots === 'object') {
    const slotMap = res.slots as Record<string, string>;
    const notesMap = (res.slotNotes ?? {}) as Record<string, string | null>;
    return Object.entries(slotMap).map(([date, status]) => ({
      id: `${date}-${status}`,
      userId: '',
      date,
      status: status as AvailabilitySlot['status'],
      notes: notesMap[date] ?? null,
      createdAt: '',
    }));
  }

  return [];
}

/** Get another user's availability slots for a given month. */
export async function getUserAvailability(
  userId: string,
  query: AvailabilityQuery,
) : Promise<AvailabilitySlot[]> {
  const res = await api.get<any>(
    `/availability/${userId}?year=${query.year}&month=${query.month}`,
  );

  if (Array.isArray(res)) return res;
  if (res?.slots && Array.isArray(res.slots)) return res.slots;
  if (res?.slots && typeof res.slots === 'object') {
    const slotMap = res.slots as Record<string, string>;
    const notesMap = (res.slotNotes ?? {}) as Record<string, string | null>;
    return Object.entries(slotMap).map(([date, status]) => ({
      id: `${date}-${status}`,
      userId,
      date,
      status: status as AvailabilitySlot['status'],
      notes: notesMap[date] ?? null,
      createdAt: '',
    }));
  }
  return [];
}

/** Bulk update availability slots (create/update multiple dates at once). */
export async function updateAvailabilityBulk(data: BulkAvailabilityPayload): Promise<AvailabilitySlot[]> {
  const res = await api.put<any>('/availability/bulk', data);
  if (Array.isArray(res)) return res;
  if (res?.slots && Array.isArray(res.slots)) return res.slots;
  return [];
}

/** Update the note on a specific availability date. */
export async function updateAvailabilityNote(data: AvailabilityNotePayload) {
  return api.patch<AvailabilitySlot>('/availability/me/note', data);
}
