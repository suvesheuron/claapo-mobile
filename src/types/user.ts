export type UserRole = 'individual' | 'company' | 'vendor' | 'admin';

export interface User {
  id: string;
  email: string;
  phone?: string;
  role: UserRole;
  displayName?: string;
  companyName?: string;
  avatarUrl?: string;
  profileScore?: number;
}
