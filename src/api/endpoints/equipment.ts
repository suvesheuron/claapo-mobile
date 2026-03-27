import { api } from '../client';
import type { VendorEquipment, VendorEquipmentAvailability } from '../../types/models';

export interface EquipmentPayload {
  name: string;
  description?: string;
  imageUrl?: string;
  currentCity?: string;
  dailyBudget?: number;
}

export interface EquipmentAvailabilityPayload {
  locationCity: string;
  availableFrom: string;
  availableTo: string;
  notes?: string;
}

export async function getMyEquipment(): Promise<VendorEquipment[]> {
  return api.get<VendorEquipment[]>('/equipment/me');
}

export async function addEquipment(data: EquipmentPayload): Promise<VendorEquipment> {
  return api.post<VendorEquipment>('/equipment', data);
}

export async function updateEquipment(
  id: string,
  data: Partial<EquipmentPayload>,
): Promise<VendorEquipment> {
  return api.patch<VendorEquipment>(`/equipment/${id}`, data);
}

export async function deleteEquipment(id: string): Promise<void> {
  return api.delete<void>(`/equipment/${id}`);
}

export async function addEquipmentAvailability(
  equipmentId: string,
  data: EquipmentAvailabilityPayload,
): Promise<VendorEquipmentAvailability> {
  return api.post<VendorEquipmentAvailability>(`/equipment/${equipmentId}/availability`, data);
}

export async function updateEquipmentAvailability(
  equipmentId: string,
  availabilityId: string,
  data: Partial<EquipmentAvailabilityPayload>,
): Promise<VendorEquipmentAvailability> {
  return api.patch<VendorEquipmentAvailability>(
    `/equipment/${equipmentId}/availability/${availabilityId}`,
    data,
  );
}

export async function deleteEquipmentAvailability(
  equipmentId: string,
  availabilityId: string,
): Promise<void> {
  return api.delete<void>(`/equipment/${equipmentId}/availability/${availabilityId}`);
}
