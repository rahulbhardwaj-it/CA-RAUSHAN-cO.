import type { Timestamp } from 'firebase/firestore';

export type AppRoute =
  | '/'
  | '/about'
  | '/services'
  | '/tax-calculator'
  | '/portfolio'
  | '/faq'
  | '/book'
  | '/portal';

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
  | 'Tax Scrutiny & Compliance'
  | 'International Taxation (UAE, UK, USA, Singapore)'
  | 'Stock & Equity Analysis';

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
  assignedAgentEmail?: string;
  assignedAgentName?: string;
  transferredBy?: string;
  transferredAt?: Timestamp | null;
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
  ownerPhone?: string;
  subject: string;
  urgency: ThreadUrgency;
  status: ThreadStatus;
  lastMessagePreview: string;
  assignedAgentEmail?: string;
  assignedAgentName?: string;
  closingComment?: string;
  resolvedAt?: Timestamp | null;
  transferredBy?: string;
  transferredAt?: Timestamp | null;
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

export interface DeskAgent {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  specialization: string;
  officeLocation: string;
  active: boolean;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface AdminAccount {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  designation: string;
  active: boolean;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type DeskLeadStatus = 'new' | 'assigned' | 'in_progress' | 'resolved';

export interface DeskLead {
  id: string;
  ownerId: string;
  fullName: string;
  phone: string;
  email: string;
  subject: string;
  urgency: ThreadUrgency;
  message: string;
  source: 'floating_desk' | 'portal_desk';
  status: DeskLeadStatus;
  assignedAgentEmail: string;
  assignedAgentName: string;
  deskNotes: string;
  closingComment?: string;
  resolvedAt?: Timestamp | null;
  transferredBy?: string;
  transferredAt?: Timestamp | null;
  threadId: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type AdminNotificationEventType =
  | 'user_registered'
  | 'consultation_booked'
  | 'portal_document_submitted'
  | 'entity_profile_updated'
  | 'live_desk_lead'
  | 'lead_assigned'
  | 'staff_account_provisioned';

export interface AdminNotification {
  id: string;
  ownerId: string;
  eventType: AdminNotificationEventType;
  actorName: string;
  actorEmail: string;
  actorPhone: string;
  summary: string;
  emailDispatched: boolean;
  createdAt: Timestamp;
}

export const SERVICE_TYPES: ConsultationServiceType[] = [
  'Audit & PSU Assurance',
  'Tax Advisory & Filing',
  'Finance & Budgeting',
  'Accounting & Bookkeeping',
  'PSU & Govt Consultancy',
  'Tax Scrutiny & Compliance',
  'International Taxation (UAE, UK, USA, Singapore)',
  'Stock & Equity Analysis',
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
  'Online / Video (PAN-India)',
  'Online / Global (UAE, UK, USA, Singapore)',
  'In-Person: Faridabad (Sector 91, 121003)',
  'In-Person: Delhi (Pitampura, 110034)',
  'In-Person: Gaya (Konch, Bihar 824207)',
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
  'UAE (Dubai / Abu Dhabi)',
  'United Kingdom (London)',
  'United States',
  'Singapore',
];
