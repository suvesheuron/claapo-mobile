import { api } from '../client';
import type { Invoice } from '../../types/models';

export interface CreateInvoicePayload {
  projectId: string;
  recipientUserId: string;
  lineItems: {
    description: string;
    quantity: number;
    unitPrice: number;
  }[];
  dueDate?: string;
}

function normalizeInvoiceDetail(raw: any): Invoice {
  // Already in expected shape
  if (raw?.issuerUserId && raw?.recipientUserId && raw?.amount !== undefined) {
    return raw as Invoice;
  }

  const lineItems = Array.isArray(raw?.lineItems)
    ? raw.lineItems.map((li: any, idx: number) => {
        const quantity = Number(li?.quantity ?? 0);
        const unitPrice =
          typeof li?.unitPrice === 'number'
            ? li.unitPrice
            : typeof li?.unitAmountPaise === 'number'
              ? li.unitAmountPaise
              : 0;
        const amount = typeof li?.amount === 'number' ? li.amount : Math.round(quantity * unitPrice);
        return {
          id: li?.id ?? `${raw?.id ?? 'invoice'}-li-${idx}`,
          invoiceId: li?.invoiceId ?? raw?.id ?? '',
          description: li?.description ?? '',
          quantity,
          unitPrice,
          amount,
        };
      })
    : [];

  const attachments = Array.isArray(raw?.attachments)
    ? raw.attachments.map((a: any, idx: number) => ({
        id: a?.id ?? `${raw?.id ?? 'invoice'}-att-${idx}`,
        fileKey: a?.fileKey ?? undefined,
        fileName: a?.fileName ?? 'Attachment',
        mimeType: a?.mimeType ?? 'application/octet-stream',
        size: typeof a?.size === 'number' ? a.size : Number(a?.size ?? 0),
        downloadUrl: a?.downloadUrl ?? undefined,
      }))
    : undefined;

  return {
    id: raw?.id ?? '',
    projectId: raw?.projectId ?? '',
    issuerUserId: raw?.issuerUserId ?? raw?.issuerId ?? '',
    recipientUserId: raw?.recipientUserId ?? raw?.recipientId ?? '',
    invoiceNumber: raw?.invoiceNumber ?? '',
    amount: raw?.amount ?? raw?.subtotalPaise ?? 0,
    gstAmount: raw?.gstAmount ?? raw?.taxAmountPaise ?? 0,
    totalAmount: raw?.totalAmount ?? raw?.totalPaise ?? 0,
    currency: raw?.currency ?? 'INR',
    status: raw?.status ?? 'draft',
    dueDate: raw?.dueDate ?? null,
    pdfKey: raw?.pdfKey ?? null,
    razorpayOrderId: raw?.razorpayOrderId ?? null,
    paidAt: raw?.paidAt ?? null,
    createdAt: raw?.createdAt ?? raw?.issuedAt ?? new Date().toISOString(),
    updatedAt: raw?.updatedAt ?? raw?.issuedAt ?? new Date().toISOString(),
    project:
      raw?.project ??
      (raw?.projectId || raw?.projectTitle
        ? {
            id: raw?.projectId ?? '',
            title: raw?.projectTitle ?? 'Project',
          }
        : undefined),
    issuer:
      raw?.issuer ??
      (raw?.fromName
        ? {
            id: raw?.issuerId ?? '',
            email: '',
            companyProfile: { companyName: raw.fromName },
          }
        : undefined),
    recipient:
      raw?.recipient ??
      (raw?.toName
        ? {
            id: raw?.recipientId ?? '',
            email: '',
            companyProfile: { companyName: raw.toName },
          }
        : undefined),
    lineItems,
    attachments,
  } as Invoice;
}

export async function getInvoices(projectId?: string): Promise<Invoice[]> {
  const qs = projectId ? `?projectId=${encodeURIComponent(projectId)}` : '';
  const res = await api.get<any>(`/invoices${qs}`);
  if (Array.isArray(res)) return res;
  if (res?.items && Array.isArray(res.items)) return res.items;
  return [];
}

export async function getInvoiceDetail(id: string): Promise<Invoice> {
  const raw = await api.get<any>(`/invoices/${id}`);
  return normalizeInvoiceDetail(raw);
}

export async function createInvoice(data: CreateInvoicePayload): Promise<Invoice> {
  return api.post<Invoice>('/invoices', data);
}

export async function sendInvoice(id: string): Promise<Invoice> {
  return api.post<Invoice>(`/invoices/${id}/send`);
}

export async function cancelInvoice(id: string): Promise<Invoice> {
  return api.patch<Invoice>(`/invoices/${id}/cancel`);
}

export async function markAsPaid(id: string): Promise<Invoice> {
  return api.patch<Invoice>(`/invoices/${id}/mark-paid`);
}

export interface InvoiceAttachmentUploadUrlResponse {
  uploadUrl: string;
  key: string;
}

export interface AddInvoiceAttachmentPayload {
  fileKey: string;
  fileName: string;
  mimeType: string;
  size: number;
}

export async function getInvoiceAttachmentUploadUrl(
  invoiceId: string,
  contentType?: string,
): Promise<InvoiceAttachmentUploadUrlResponse> {
  const qs = contentType ? `?contentType=${encodeURIComponent(contentType)}` : '';
  return api.get<InvoiceAttachmentUploadUrlResponse>(`/invoices/${invoiceId}/attachments/upload-url${qs}`);
}

export async function addInvoiceAttachment(
  invoiceId: string,
  dto: AddInvoiceAttachmentPayload,
): Promise<any> {
  return api.post(`/invoices/${invoiceId}/attachments`, dto);
}
