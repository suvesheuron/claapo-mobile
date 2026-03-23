import { api } from '../client';

/**
 * Get current user's profile.
 * Backend returns { id, email, phone, role, profile: {...} }
 * We remap to { ...user, individualProfile/companyProfile/vendorProfile: profile }
 * so screens can access role-specific profile data consistently.
 */
export async function getMyProfile() {
  const res = await api.get<any>('/profile/me');
  return normalizeProfile(res);
}

export async function getPublicProfile(userId: string) {
  const res = await api.get<any>(`/profile/${userId}`);
  return normalizeProfile(res);
}

function normalizeProfile(res: any) {
  if (!res) return res;
  const { profile, ...user } = res;
  const role = user.role;
  const normalized: any = { ...user };
  if (role === 'individual') {
    normalized.individualProfile = profile;
  } else if (role === 'company') {
    normalized.companyProfile = profile;
  } else if (role === 'vendor') {
    normalized.vendorProfile = profile;
  }
  // Also keep raw profile for backward compat
  normalized.profile = profile;
  return normalized;
}

export async function updateIndividualProfile(data: Record<string, unknown>) {
  return api.patch('/profile/individual', data);
}

export async function updateCompanyProfile(data: Record<string, unknown>) {
  return api.patch('/profile/company', data);
}

export async function updateVendorProfile(data: Record<string, unknown>) {
  return api.patch('/profile/vendor', data);
}

// ─── Sub-user (team management) ──────────────────────────────────────────────

export interface SubUser {
  id: string;
  email: string;
  phone: string;
  isActive: boolean;
  createdAt: string;
  assignedProjects?: Array<{ id: string; title: string }>;
}

export async function listSubUsers(): Promise<SubUser[]> {
  const res = await api.get<any>('/profile/sub-users/list');
  if (res?.items && Array.isArray(res.items)) {
    // Backend now returns assignedProjects
    return res.items.map((item: any) => ({
      ...item,
      assignedProjects: item.assignedProjects ?? [],
    })) as SubUser[];
  }
  if (Array.isArray(res)) return res as SubUser[];
  return [] as SubUser[];
}

export async function createSubUser(data: {
  email: string;
  phone: string;
  password: string;
}): Promise<any> {
  return api.post('/profile/sub-users', data);
}

export async function assignSubUserProject(
  subUserId: string,
  projectId: string,
): Promise<any> {
  return api.post(`/profile/sub-users/${subUserId}/assign-project`, { projectId });
}

export async function deleteSubUser(subUserId: string): Promise<any> {
  return api.delete(`/profile/sub-users/${subUserId}`);
}

export async function transferSubUser(
  subUserId: string,
  newMainUserId: string,
): Promise<any> {
  return api.patch(`/profile/sub-users/${subUserId}/transfer`, { newMainUserId });
}
