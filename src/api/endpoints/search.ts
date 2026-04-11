import { api } from '../client';
import type { User } from '../../types/models';

export interface SearchCrewParams {
  skill?: string;
  name?: string;
  city?: string;
  rateMin?: number;
  rateMax?: number;
  [key: string]: string | number | undefined;
}

export interface SearchVendorsParams {
  // Backend expects query param named `type`
  type?: string;
  city?: string;
  companyName?: string;
  equipmentName?: string;
  startDate?: string;
  endDate?: string;
  [key: string]: string | number | undefined;
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const entries = Object.entries(params).filter(
    ([, v]) => v !== undefined && v !== '',
  );
  if (entries.length === 0) return '';
  return '?' + entries.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');
}

export async function searchCrew(params: SearchCrewParams): Promise<User[]> {
  const query = buildQuery(params);
  const res = await api.get<{ items: any[]; meta: Record<string, unknown> }>(`/search/crew${query}`);
  // Backend returns flat search results — normalize into User shape
  return (res.items ?? []).map((item) => ({
    id: item.userId ?? item.id,
    email: item.email ?? '',
    role: 'individual' as const,
    individualProfile: {
      displayName: item.displayName ?? 'Unknown',
      bio: item.bio,
      skills: item.skills ?? [],
      locationCity: item.locationCity,
      locationState: item.locationState,
      dailyBudget: item.dailyBudget,
      avatarKey: item.avatarKey,
      profileScore: item.profileScore,
    },
  })) as User[];
}

export async function searchVendors(params: SearchVendorsParams): Promise<User[]> {
  const query = buildQuery(params);
  const res = await api.get<{ items: any[]; meta: Record<string, unknown> }>(`/search/vendors${query}`);
  // Backend returns flat search results — normalize into User shape
  return (res.items ?? []).map((item) => ({
    id: item.userId ?? item.id,
    email: item.email ?? '',
    role: 'vendor' as const,
    vendorProfile: {
      companyName: item.companyName ?? item.displayName ?? 'Unknown',
      vendorType: item.vendorType,
      locationCity: item.locationCity,
      locationState: item.locationState,
      logoKey: item.logoKey ?? item.avatarKey,
      equipment: item.equipment ?? [],
    },
  })) as User[];
}

export async function getVendorEquipment(vendorUserId: string): Promise<any[]> {
  return api.get<any[]>(`/equipment/vendor/${vendorUserId}`);
}
