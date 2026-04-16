import type { VendorType } from './models';

export type AuthStackParamList = {
  Login: undefined;
  UserTypeSelect: undefined;
  IndividualRegistration: undefined;
  CompanyRegistration: undefined;
  VendorRegistration: undefined;
  OtpVerify: {
    phone: string;
    type: 'registration' | 'login' | 'password_reset';
    registrationRole?: 'individual' | 'company' | 'vendor';
    profileSetup?: {
      displayName?: string;
      skills?: string[];
      genres?: string[];
      genre?: string;
      companyType?: string;
      companyName?: string;
      vendorType?: VendorType;
      vendorServiceCategory?: string;
    };
  };
  ForgotPassword: undefined;
};

export type IndividualTabParamList = {
  HomeTab: undefined;
  BookingsTab: undefined;
  ChatTab: undefined;
  InvoicesTab: undefined;
  ProfileTab: undefined;
};

export type CompanyTabParamList = {
  HomeTab: undefined;
  ProjectsTab: undefined;
  ChatTab: undefined;
  SearchTab: undefined;
  ProfileTab: undefined;
};

export type VendorTabParamList = {
  HomeTab: undefined;
  BookingsTab: undefined;
  ChatTab: undefined;
  EquipmentTab: undefined;
  ProfileTab: undefined;
};

export type AdminTabParamList = {
  DashboardTab: undefined;
  UsersTab: undefined;
  ProjectsTab: undefined;
  InvoicesTab: undefined;
  SettingsTab: undefined;
};

// Stack param lists for each tab
export type HomeStackParamList = {
  Dashboard: undefined;
  Notifications: undefined;
  Availability: undefined;
  Earnings: undefined;
  Spending: undefined;
};

export type BookingsStackParamList = {
  BookingsList: undefined;
  BookingDetail: { bookingId: string };
};

export type ChatStackParamList = {
  ChatList: undefined;
  ChatScreen: {
    userId: string;
    displayName: string;
    avatarUrl?: string | null;
    role?: string;
    companyName?: string;
    projectId?: string;
    projectTitle?: string;
  };
};

export type ProjectsStackParamList = {
  ProjectsList: undefined;
  ProjectDetail: { projectId: string };
  CreateProject: undefined;
  OngoingProjects: undefined;
  CancelRequests: undefined;
};

export type InvoicesStackParamList = {
  InvoicesList: undefined;
  InvoiceDetail: { invoiceId: string };
  CreateInvoice: undefined;
};

export type SearchStackParamList = {
  Search: undefined;
  OtherUserProfile: { userId: string };
};

export type EquipmentStackParamList = {
  EquipmentList: undefined;
  EquipmentDetail: { equipmentId: string };
  AddEditEquipment: { equipmentId?: string };
};

export type ProfileStackParamList = {
  ProfileView: undefined;
  ProfileEdit: undefined;
  OtherUserProfile: { userId: string };
  Settings: undefined;
  Team: undefined;
};
