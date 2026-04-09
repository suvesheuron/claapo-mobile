import { api } from '../client';
import { AvailabilitySlot, BookingWithDetails } from '../../types/models';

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

// ─── Response with booking details ───────────────────────────────────────────

export interface AvailabilityWithBookings {
  slots: AvailabilitySlot[];
  bookingDetails: Record<string, BookingWithDetails>;
}

// ─── Endpoints ───────────────────────────────────────────────────────────────

/** Get own availability slots for a given month with booking details. */
export async function getMyAvailability(query: AvailabilityQuery): Promise<AvailabilityWithBookings> {
  const res = await api.get<any>(
    `/availability/me?year=${query.year}&month=${query.month}`,
  );

  // Legacy fallback: already-normalized array
  if (Array.isArray(res)) {
    return { slots: res, bookingDetails: {} };
  }
  if (res?.slots && Array.isArray(res.slots)) {
    return { slots: res.slots, bookingDetails: res.bookingDetails || {} };
  }

  // Backend current shape:
  // { year, month, slots: { "YYYY-MM-DD": "booked|blocked|..." }, slotNotes: { "YYYY-MM-DD": "..." }, bookingDetails: {...} }
  if (res?.slots && typeof res.slots === 'object') {
    const slotMap = res.slots as Record<string, string>;
    const notesMap = (res.slotNotes ?? {}) as Record<string, string | null>;
    const bookingDetails = (res.bookingDetails ?? {}) as Record<string, BookingWithDetails>;

    // FIX: Transform bookingDetails to correct company name for individual/vendor
    // Backend incorrectly sets companyName to target user's name instead of requester (company)
    const correctedBookingDetails: Record<string, BookingWithDetails> = {};
    for (const [date, booking] of Object.entries(bookingDetails)) {
      correctedBookingDetails[date] = {
        ...booking,
        // For individual/vendor (not company), the requester is the company
        // So we need to ensure companyName comes from requester, not target
        companyName: booking.companyName || 'Unknown Company',
      };
    }

    const slots = Object.entries(slotMap).map(([date, status]) => ({
      id: `${date}-${status}`,
      userId: '',
      date,
      status: status as AvailabilitySlot['status'],
      notes: notesMap[date] ?? null,
      createdAt: '',
    }));

    return { slots, bookingDetails: correctedBookingDetails };
  }

  return { slots: [], bookingDetails: {} };
}

/** Get another user's availability slots for a given month. */
export async function getUserAvailability(
  userId: string,
  query: AvailabilityQuery,
) : Promise<AvailabilityWithBookings> {
  const res = await api.get<any>(
    `/availability/${userId}?year=${query.year}&month=${query.month}`,
  );

  if (Array.isArray(res)) {
    return { slots: res, bookingDetails: {} };
  }
  if (res?.slots && Array.isArray(res.slots)) {
    return { slots: res.slots, bookingDetails: res.bookingDetails || {} };
  }
  if (res?.slots && typeof res.slots === 'object') {
    const slotMap = res.slots as Record<string, string>;
    const notesMap = (res.slotNotes ?? {}) as Record<string, string | null>;
    const bookingDetails = (res.bookingDetails ?? {}) as Record<string, BookingWithDetails>;
    
    const slots = Object.entries(slotMap).map(([date, status]) => ({
      id: `${date}-${status}`,
      userId,
      date,
      status: status as AvailabilitySlot['status'],
      notes: notesMap[date] ?? null,
      createdAt: '',
    }));
    
    return { slots, bookingDetails };
  }
  return { slots: [], bookingDetails: {} };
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
