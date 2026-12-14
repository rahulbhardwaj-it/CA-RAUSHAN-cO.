import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'client' | 'partner';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  companyName: string;
  panOrGstin: string;
  city: string;
  role: UserRole;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type ConsultationServiceType =
  | 'Audit & PSU Assurance'
  | 'Tax Advisory & Filing'
  | 'Finance & Budgeting'
  | 'Accounting & Bookkeeping'
  | 'PSU & Govt Consultancy'
  | 'Tax Scrutiny & Compliance';

export type ConsultationSlot =
  | '10:00 AM IST'
  | '12:00 PM IST'
  | '03:00 PM IST'
  | '05:30 PM IST';

export type ConsultationStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface ConsultationBooking {
  id: string;
  ownerId: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  serviceType: ConsultationServiceType;
  preferredDate: string;
  preferredSlot: ConsultationSlot;
  notes: string;
  status: ConsultationStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type DocumentCategory =
  | 'Income Tax & ITR'
  | 'GST Returns'
  | 'TDS & Form 16'
  | 'Audit & Financials'
  | 'ROC & Compliance'
  | 'CA Advisory Memo';

export type DocumentStatus = 'submitted' | 'under_review' | 'verified' | 'action_required';

export interface PortalDocument {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  title: string;
  category: DocumentCategory;
  assessmentYear: string;
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  checksumSha256: string;
  clientNotes: string;
  partnerRemarks: string;
  status: DocumentStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type ThreadUrgency =
  | 'Standard Query'
  | 'Urgent Scrutiny / Notice'
  | 'Deadline Today';

export type ThreadStatus = 'open' | 'in_progress' | 'resolved';

export interface SupportThread {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  subject: string;
  urgency: ThreadUrgency;
  status: ThreadStatus;
  lastMessagePreview: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface SupportMessage {
  id: string;
  threadId: string;
  senderId: string;
  senderName: string;
  senderRole: 'client' | 'partner';
  body: string;
  createdAt: Timestamp;
}

export const SERVICE_TYPES: ConsultationServiceType[] = [
  'Audit & PSU Assurance',
  'Tax Advisory & Filing',
  'Finance & Budgeting',
  'Accounting & Bookkeeping',
  'PSU & Govt Consultancy',
  'Tax Scrutiny & Compliance',
];

export const CONSULTATION_SLOTS: ConsultationSlot[] = [
  '10:00 AM IST',
  '12:00 PM IST',
  '03:00 PM IST',
  '05:30 PM IST',
];

export const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  'Income Tax & ITR',
  'GST Returns',
  'TDS & Form 16',
  'Audit & Financials',
  'ROC & Compliance',
  'CA Advisory Memo',
];

export const ASSESSMENT_YEARS: string[] = [
  'AY 2027-28',
  'AY 2026-27',
  'AY 2025-26',
  'AY 2024-25',
];

export const PAN_INDIA_CITIES: string[] = [
  'Online / PAN-India',
  'Delhi NCR',
  'Mumbai',
  'Bengaluru',
  'Patna',
  'Kolkata',
  'Chennai',
  'Hyderabad',
  'Pune',
  'Ahmedabad',
  'Lucknow',
  'Jaipur',
  'Bhubaneswar',
];
