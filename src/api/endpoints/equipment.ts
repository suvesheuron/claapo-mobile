import { api } from '../client';
import type { VendorEquipment } from '../../types/models';

export interface EquipmentPayload {
  name: string;
  description?: string;
  imageUrl?: string;
  currentCity?: string;
  dailyRateMin?: number;
  dailyRateMax?: number;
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
