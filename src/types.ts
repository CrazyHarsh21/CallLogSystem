import { Timestamp } from 'firebase/firestore';

export type RoleType = 'admin' | 'sub_admin' | 'user';
export type TicketStatus = 'Pending' | 'Resolved' | 'Not Resolved';

export interface UserProfile {
  uid: string;
  email: string;
  employeeId: string;
  name: string;
  phone: string;
  department: string;
  location: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface UserRole {
  uid: string;
  email: string;
  name: string;
  role: RoleType;
  canViewAllLogs: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SubAdminInvite {
  id: string;
  email: string;
  employeeId: string;
  name: string;
  phone: string;
  department: string;
  location: string;
  canViewAllLogs: boolean;
  status: 'pending' | 'activated';
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CallLog {
  id: string;
  ticketNumber: string;
  ticketSeq: number;
  userId: string;
  userEmail: string;
  employeeId: string;
  employeeName: string;
  phone: string;
  department: string;
  location: string;
  issueType: string;
  comment: string;
  status: TicketStatus;
  resolutionNote: string;
  dateKey: string;
  monthKey: string;
  resolvedByUid: string;
  resolvedByName: string;
  resolvedAt?: Timestamp | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface MasterOption {
  id: string;
  name: string;
  sortOrder: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SupportSettings {
  companyName: string;
  supportName: string;
  supportPhone: string;
  updatedAt?: Timestamp | null;
}

export type AppTab = 'dashboard' | 'log' | 'tickets' | 'excel' | 'admin' | 'profile';
