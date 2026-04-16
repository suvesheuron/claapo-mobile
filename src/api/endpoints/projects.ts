import { api } from '../client';
import { Project, BookingRequest } from '../../types/models';

export interface ProjectWithStats extends Project {
  conversationCount?: number;
  invoiceCount?: number;
  bookingCount?: number;
}

export interface CreateProjectPayload {
  title: string;
  description?: string;
  productionHouseName?: string;
  startDate: string;
  endDate: string;
  deliveryDate?: string;
  shootDates?: string[];
  shootLocations?: string[];
  locationCity?: string;
  budget?: number;
}

export async function getProjects() {
  const res = await api.get<any>('/projects');
  if (Array.isArray(res)) return res as Project[];
  if (res?.items && Array.isArray(res.items)) return res.items as Project[];
  return [] as Project[];
}

export async function getProjectsLimited(limit: number) {
  const res = await api.get<any>(`/projects?limit=${limit}`);
  if (Array.isArray(res)) return res as Project[];
  if (res?.items && Array.isArray(res.items)) return res.items as Project[];
  return [] as Project[];
}

export async function getProjectsWithStats(limit = 100) {
  const res = await api.get<any>(`/projects/my/with-stats?limit=${limit}`);
  if (Array.isArray(res)) return res as ProjectWithStats[];
  if (res?.items && Array.isArray(res.items)) return res.items as ProjectWithStats[];
  return [] as ProjectWithStats[];
}

export async function getProjectDetail(id: string) {
  return api.get<Project>(`/projects/${id}`);
}

export async function createProject(data: CreateProjectPayload) {
  return api.post<Project>('/projects', data);
}

export async function updateProject(id: string, data: Partial<CreateProjectPayload>) {
  return api.patch<Project>(`/projects/${id}`, data);
}

export async function deleteProject(id: string) {
  return api.delete<void>(`/projects/${id}`);
}

export async function getOngoingProjects() {
  const res = await api.get<any>('/bookings/incoming?status=accepted&status=locked');
  if (Array.isArray(res)) return res as BookingRequest[];
  if (res?.items && Array.isArray(res.items)) return res.items as BookingRequest[];
  return [] as BookingRequest[];
}
