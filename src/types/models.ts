// ─── Enums (as union types) ──────────────────────────────────────────────────

export type UserRole = 'individual' | 'company' | 'vendor' | 'admin';

export type VendorType = 'all' | 'equipment' | 'lighting' | 'transport' | 'catering';

export type ProjectStatus = 'draft' | 'open' | 'active' | 'completed' | 'cancelled';

export type BookingStatus =
  | 'pending'
  | 'accepted'
  | 'declined'
  | 'locked'
  | 'cancel_requested'
  | 'cancelled'
  | 'expired'
  | 'completed';

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';

export type MessageType = 'text' | 'image' | 'file' | 'invoice_link';

export type SlotStatus = 'available' | 'booked' | 'blocked' | 'past_work';

export type OtpType = 'registration' | 'login' | 'password_reset';

// ─── Auth ────────────────────────────────────────────────────────────────────

export interface AuthUser {
  id: string;
  email: string;
  phone?: string;
  role: UserRole;
  /** Null for main users (company/vendor), UUID for subusers pointing to parent */
  mainUserId?: string | null;
}

// ─── User ────────────────────────────────────────────────────────────────────

export interface User {
  id: string;
  mainUserId?: string | null;
  email: string;
  phone: string;
  role: UserRole;
  isVerified: boolean;
  isActive: boolean;
  fcmToken?: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  individualProfile?: IndividualProfile | null;
  companyProfile?: CompanyProfile | null;
  vendorProfile?: VendorProfile | null;
}

// ─── Profiles ────────────────────────────────────────────────────────────────

export interface IndividualProfile {
  id: string;
  userId: string;
  displayName: string;
  bio?: string | null;
  aboutMe?: string | null;
  skills: string[];
  genres?: string[] | null;
  address?: string | null;
  locationCity?: string | null;
  locationState?: string | null;
  lat?: number | null;
  lng?: number | null;
  dailyBudget?: number | null;
  avatarKey?: string | null;
  showreelKey?: string | null;
  imdbUrl?: string | null;
  instagramUrl?: string | null;
  linkedinUrl?: string | null;
  twitterUrl?: string | null;
  youtubeUrl?: string | null;
  vimeoUrl?: string | null;
  profileScore: number;
  isAvailable: boolean;
  panNumber?: string | null;
  gstNumber?: string | null;
  bankAccountName?: string | null;
  bankAccountNumber?: string | null;
  ifscCode?: string | null;
  bankName?: string | null;
  upiId?: string | null;
}

export interface SubUser {
  id: string;
  email: string;
  phone: string;
  isActive: boolean;
  createdAt: string;
  assignedProjects?: { id: string; title: string }[];
}

export interface CompanyProfile {
  id: string;
  userId: string;
  companyName: string;
  gstNumber?: string | null;
  panNumber?: string | null;
  companyType?: string | null;
  website?: string | null;
  instagramUrl?: string | null;
  linkedinUrl?: string | null;
  twitterUrl?: string | null;
  youtubeUrl?: string | null;
  vimeoUrl?: string | null;
  imdbUrl?: string | null;
  address?: string | null;
  locationCity?: string | null;
  locationState?: string | null;
  bio?: string | null;
  aboutUs?: string | null;
  logoKey?: string | null;
  isGstVerified: boolean;
  bankAccountName?: string | null;
  bankAccountNumber?: string | null;
  ifscCode?: string | null;
  bankName?: string | null;
  upiId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface VendorProfile {
  id: string;
  userId: string;
  companyName: string;
  vendorType: VendorType;
  vendorServiceCategory?: string | null;
  gstNumber?: string | null;
  panNumber?: string | null;
  isGstVerified: boolean;
  website?: string | null;
  instagramUrl?: string | null;
  linkedinUrl?: string | null;
  twitterUrl?: string | null;
  youtubeUrl?: string | null;
  vimeoUrl?: string | null;
  imdbUrl?: string | null;
  logoKey?: string | null;
  address?: string | null;
  locationCity?: string | null;
  locationState?: string | null;
  bio?: string | null;
  aboutUs?: string | null;
  bankAccountName?: string | null;
  bankAccountNumber?: string | null;
  ifscCode?: string | null;
  bankName?: string | null;
  upiId?: string | null;
  equipment?: VendorProfileEquipmentSummary[] | null;
  createdAt: string;
  updatedAt: string;
}

export interface VendorProfileEquipmentSummary {
  id: string;
  name: string;
  imageUrl?: string | null;
  currentCity?: string | null;
}

// ─── Projects ────────────────────────────────────────────────────────────────

export interface Project {
  id: string;
  companyUserId: string;
  title: string;
  productionHouseName?: string | null;
  description?: string | null;
  startDate: string;
  endDate: string;
  deliveryDate?: string | null;
  shootDates: string[];
  shootLocations: string[];
  locationCity?: string | null;
  budget?: number | null;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
  roles?: ProjectRole[];
  bookings?: BookingRequest[];
}

export interface ProjectRole {
  id: string;
  projectId: string;
  roleName: string;
  qty: number;
  rateMin?: number | null;
  rateMax?: number | null;
  createdAt: string;
}

// ─── Bookings ────────────────────────────────────────────────────────────────

export interface BookingRequest {
  id: string;
  projectId: string;
  requesterUserId: string;
  targetUserId: string;
  projectRoleId?: string | null;
  vendorEquipmentId?: string | null;
  status: BookingStatus;
  rateOffered?: number | null;
  message?: string | null;
  shootDates: string[];
  shootLocations: string[];
  lockedAt?: string | null;
  respondedAt?: string | null;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
  cancelledByUserId?: string | null;
  cancelReason?: string | null;
  cancelledAt?: string | null;
  cancelRequestReason?: string | null;
  cancelRequestedAt?: string | null;
  counterRate?: number | null;
  counterMessage?: string | null;
  counterAt?: string | null;
  // Relations (populated by API)
  project?: Project;
  requester?: User;
  target?: User;
  projectRole?: ProjectRole | null;
  vendorEquipment?: VendorEquipment | null;
}

// ─── Chat & Messaging ───────────────────────────────────────────────────────

export interface Conversation {
  id: string;
  projectId: string;
  participantA: string;
  participantB: string;
  lastMessageAt?: string | null;
  createdAt: string;
  updatedAt: string;
  // Relations (populated by API)
  project?: Project;
  participantAUser?: User;
  participantBUser?: User;
  messages?: Message[];
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  type: MessageType;
  content?: string | null;
  mediaKey?: string | null;
  isRead: boolean;
  isPinned: boolean;
  deletedAt?: string | null;
  forwardedFromId?: string | null;
  replyToId?: string | null;
  readAt?: string | null;
  createdAt: string;
  // Relations
  sender?: User;
  replyTo?: Message | null;
}

/** Flattened chat message for UI rendering. */
export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  type: MessageType;
  content?: string | null;
  mediaKey?: string | null;
  isRead: boolean;
  isPinned: boolean;
  replyTo?: { id: string; content?: string | null; senderName: string } | null;
  createdAt: string;
  isMine: boolean;
}

// ─── Invoices ────────────────────────────────────────────────────────────────

export interface Invoice {
  id: string;
  projectId: string;
  issuerUserId: string;
  recipientUserId: string;
  invoiceNumber: string;
  amount: number;
  gstAmount: number;
  totalAmount: number;
  currency: string;
  status: InvoiceStatus;
  dueDate?: string | null;
  pdfKey?: string | null;
  razorpayOrderId?: string | null;
  paidAt?: string | null;
  createdAt: string;
  updatedAt: string;
  // Relations
  project?: Project;
  issuer?: User;
  recipient?: User;
  lineItems?: InvoiceLineItem[];
  attachments?: InvoiceAttachment[];
  // Extended details for invoices (from backend API)
  issuerDetails?: {
    name: string;
    gstNumber?: string | null;
    panNumber?: string | null;
    address?: string | null;
    bankAccountName?: string | null;
    bankAccountNumber?: string | null;
    ifscCode?: string | null;
    bankName?: string | null;
    upiId?: string | null;
  };
  recipientDetails?: {
    name: string;
    gstNumber?: string | null;
    panNumber?: string | null;
    address?: string | null;
    bankAccountName?: string | null;
    bankAccountNumber?: string | null;
    ifscCode?: string | null;
    bankName?: string | null;
    upiId?: string | null;
  };
}

export interface InvoiceLineItem {
  id: string;
  invoiceId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface InvoiceAttachment {
  id: string;
  fileKey?: string;
  fileName: string;
  mimeType: string;
  size: number;
  downloadUrl?: string | null;
}

// ─── Equipment ───────────────────────────────────────────────────────────────

export interface VendorEquipment {
  id: string;
  vendorUserId: string;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  currentCity?: string | null;
  dailyBudget?: number | null;
  createdAt: string;
  updatedAt: string;
  availabilities?: VendorEquipmentAvailability[];
}

export interface VendorEquipmentAvailability {
  id: string;
  equipmentId: string;
  locationCity: string;
  availableFrom: string;
  availableTo: string;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

// ─── Availability ────────────────────────────────────────────────────────────

export interface AvailabilitySlot {
  id: string;
  userId: string;
  date: string;
  status: SlotStatus;
  notes?: string | null;
  createdAt: string;
}

export interface BookingWithDetails {
  id: string;
  projectTitle: string;
  projectId: string;
  companyUserId: string;
  companyName: string;
  targetUserId: string;
  targetDisplayName: string;
  roleName?: string | null;
  rateOffered?: number | null;
  status: BookingStatus;
  shootDates: string[];
  shootLocations: string[];
  message?: string | null;
  invoiceId?: string | null;
  invoiceStatus?: string | null;
  conversationId?: string | null;
}

// ─── Notifications ───────────────────────────────────────────────────────────

export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  body?: string | null;
  data?: Record<string, unknown> | null;
  readAt?: string | null;
  createdAt: string;
}

// ─── Reviews ─────────────────────────────────────────────────────────────────

export interface Review {
  id: string;
  bookingId: string;
  reviewerUserId: string;
  revieweeUserId: string;
  rating: number;
  text?: string | null;
  createdAt: string;
  updatedAt: string;
  reviewer?: User;
  reviewee?: User;
}

// ─── Portfolio ───────────────────────────────────────────────────────────────

export interface PortfolioItem {
  id: string;
  userId: string;
  title: string;
  imageKey: string;
  category?: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

// ─── Contracts ───────────────────────────────────────────────────────────────

export interface Contract {
  id: string;
  bookingId: string;
  fileKey: string;
  fileName: string;
  signedByA: boolean;
  signedByB: boolean;
  createdAt: string;
  updatedAt: string;
}
