import { api } from '../client';
import type { Invoice } from '../../types/models';

export interface CreateInvoicePayload {
  projectId: string;
  lineItems: {
    description: string;
    quantity: number;
    unitPrice: number;
  }[];
  dueDate?: string;
}

export async function getInvoices(): Promise<Invoice[]> {
  const res = await api.get<any>('/invoices');
  if (Array.isArray(res)) return res;
  if (res?.items && Array.isArray(res.items)) return res.items;
  return [];
}

export async function getInvoiceDetail(id: string): Promise<Invoice> {
  return api.get<Invoice>(`/invoices/${id}`);
}

export async function createInvoice(data: CreateInvoicePayload): Promise<Invoice> {
  return api.post<Invoice>('/invoices', data);
}

export async function sendInvoice(id: string): Promise<Invoice> {
  return api.patch<Invoice>(`/invoices/${id}/send`);
}

export async function cancelInvoice(id: string): Promise<Invoice> {
  return api.patch<Invoice>(`/invoices/${id}/cancel`);
}

export async function markAsPaid(id: string): Promise<Invoice> {
  return api.patch<Invoice>(`/invoices/${id}/mark-paid`);
}
