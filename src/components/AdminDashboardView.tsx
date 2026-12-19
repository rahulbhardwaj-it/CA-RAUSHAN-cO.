import { useMemo, useState, type FormEvent } from 'react';
import {
  Archive,
  ArrowRightLeft,
  BarChart3,
  CheckCircle2,
  Copy,
  Headset,
  KeyRound,
  LayoutDashboard,
  Mail,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type { Timestamp } from 'firebase/firestore';
import {
  SERVICE_TYPES,
  type AdminAccount,
  type AdminNotification,
  type ConsultationBooking,
  type ConsultationStatus,
  type DeskAgent,
  type DeskLead,
  type DeskLeadStatus,
  type DocumentStatus,
  type PortalDocument,
  type SupportMessage,
  type SupportThread,
  type ThreadStatus,
  type ThreadUrgency,
  type UserProfile,
} from '@/src/types/firm';
import { FIRM_NAME, OFFICE_LOCATIONS, buildWhatsAppUrl } from '@/src/data/firmData';
import { generateStrongTempPassword } from '@/src/lib/firebase';
import {
  formatReadableTs,
  getCurrentFinancialYear,
  getFinancialYearForDate,
  getFinancialYearRangeLabel,
  getRecentFinancialYears,
  isWithinTimeWindow,
  timestampToDate,
  type TimePeriodWindow,
} from '@/src/lib/financialYear';

export type AdminSectionTab =
  | 'admin-home'
  | 'admin-agent-insights'
  | 'admin-closed-bin'
  | 'admin-bookings'
  | 'admin-docs'
  | 'admin-desk'
  | 'admin-agents';

export interface GeneratedStaffCredentials {
  role: 'CA Desk Agent' | 'Admin';
  fullName: string;
  email: string;
  password: string;
  alreadyExisted: boolean;
  verificationSent: boolean;
}

interface AdminDashboardViewProps {
  activeSection: AdminSectionTab;
  smtpConfigured: boolean | null;
  adminUsers: UserProfile[];
  adminBookings: ConsultationBooking[];
  adminDocuments: PortalDocument[];
  adminThreads: SupportThread[];
  adminLeads: DeskLead[];
  deskAgents: DeskAgent[];
  adminAccounts: AdminAccount[];
  rootAdminEmails: string[];
  adminNotifications: AdminNotification[];
  selectedThreadId: string | null;
  threadMessages: SupportMessage[];
  onNavigateSection: (section: AdminSectionTab) => void;
  onSelectThread: (threadId: string | null) => void;
  onReplyThread: (threadId: string, body: string) => Promise<void>;
  onUpdateThreadStatus: (
    threadId: string,
    status: ThreadStatus,
    closingComment?: string,
  ) => Promise<void>;
  onAssignThreadAgent: (threadId: string, agentEmail: string) => Promise<void>;
  onUpdateBookingStatus: (bookingId: string, status: ConsultationStatus) => Promise<void>;
  onAssignBookingAgent: (bookingId: string, agentEmail: string) => Promise<void>;
  onUpdateDocument: (docId: string, status: DocumentStatus, remarks: string) => Promise<void>;
  onDeleteDocument: (docItem: PortalDocument) => Promise<void>;
  onAssignLeadAgent: (lead: DeskLead, agentEmail: string) => Promise<void>;
  onTransferLeadAgent: (
    lead: DeskLead,
    targetEmail: string,
    handoverNote?: string,
  ) => Promise<void>;
  onUpdateLeadStatus: (
    leadId: string,
    status: DeskLeadStatus,
    deskNotes: string,
    closingComment?: string,
  ) => Promise<void>;
  onDeleteLead: (leadId: string) => Promise<void>;
  onAddDeskAgent: (payload: {
    fullName: string;
    email: string;
    phone: string;
    specialization: string;
    officeLocation: string;
    customPassword?: string;
  }) => Promise<{ error: string | null; credentials?: GeneratedStaffCredentials }>;
  onToggleDeskAgentActive: (agent: DeskAgent) => Promise<void>;
  onDeleteDeskAgent: (agentEmail: string) => Promise<void>;
  onAddAdminAccount: (payload: {
    fullName: string;
    email: string;
    phone: string;
    designation: string;
    customPassword?: string;
  }) => Promise<{ error: string | null; credentials?: GeneratedStaffCredentials }>;
  onToggleAdminAccountActive: (adminAcc: AdminAccount) => Promise<void>;
  onDeleteAdminAccount: (adminEmail: string) => Promise<void>;
  onSendStaffResetEmail: (email: string) => Promise<{ error: string | null }>;
}

function formatTs(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  return ts.toDate().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface ClosedCallItem {
  id: string;
  recordType: 'Desk Lead' | 'Live Chat' | 'Consultation';
  subject: string;
  queryDetail: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  agentName: string;
  agentEmail: string;
  closingComment: string;
  closedAt: Timestamp | null;
  financialYear: string;
}

export function AdminDashboardView({
  activeSection,
  smtpConfigured,
  adminUsers,
  adminBookings,
  adminDocuments,
  adminThreads,
  adminLeads,
  deskAgents,
  adminAccounts,
  rootAdminEmails,
  adminNotifications,
  selectedThreadId,
  threadMessages,
  onNavigateSection,
  onSelectThread,
  onReplyThread,
  onUpdateThreadStatus,
  onAssignThreadAgent,
  onUpdateBookingStatus,
  onAssignBookingAgent,
  onUpdateDocument,
  onDeleteDocument,
  onAssignLeadAgent,
  onTransferLeadAgent,
  onUpdateLeadStatus,
  onDeleteLead,
  onAddDeskAgent,
  onToggleDeskAgentActive,
  onDeleteDeskAgent,
  onAddAdminAccount,
  onToggleAdminAccountActive,
  onDeleteAdminAccount,
  onSendStaffResetEmail,
}: AdminDashboardViewProps) {
  const currentFY = useMemo(() => getCurrentFinancialYear(), []);
  const fyOptions = useMemo(() => getRecentFinancialYears(4), []);

  const [searchTerm, setSearchTerm] = useState('');
  const [bookingFilter, setBookingFilter] = useState<'All' | ConsultationStatus>('All');
  const [docFilter, setDocFilter] = useState<'All' | DocumentStatus>('All');
  const [leadFilter, setLeadFilter] = useState<'All' | DeskLeadStatus>('All');
  const [threadFilter, setThreadFilter] = useState<'All' | ThreadStatus>('All');
  const [urgencyFilter, setUrgencyFilter] = useState<'All' | ThreadUrgency>('All');

  // Agent Insights & Transfer state
  const [selectedAgentFilter, setSelectedAgentFilter] = useState<string>('ALL');
  const [insightsWindow, setInsightsWindow] = useState<TimePeriodWindow>('all');
  const [insightTicketTab, setInsightTicketTab] = useState<'assigned' | 'closed'>('assigned');
  const [transferTargets, setTransferTargets] = useState<Record<string, string>>({});
  const [transferNotice, setTransferNotice] = useState<string | null>(null);

  // Closed Calls Financial Year Bin state
  const [binFyFilter, setBinFyFilter] = useState<string>(currentFY);
  const [binAgentFilter, setBinAgentFilter] = useState<string>('ALL');
  const [binTypeFilter, setBinTypeFilter] = useState<
    'ALL' | 'Desk Lead' | 'Live Chat' | 'Consultation'
  >('ALL');

  const [remarkDrafts, setRemarkDrafts] = useState<Record<string, string>>({});
  const [leadAssignDrafts, setLeadAssignDrafts] = useState<Record<string, string>>({});
  const [leadClosingDrafts, setLeadClosingDrafts] = useState<Record<string, string>>({});
  const [threadClosingDrafts, setThreadClosingDrafts] = useState<Record<string, string>>({});
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  // Add Desk Agent form state
  const [agentName, setAgentName] = useState('');
  const [agentEmail, setAgentEmail] = useState('');
  const [agentPhone, setAgentPhone] = useState('');
  const [agentSpec, setAgentSpec] = useState('Tax Scrutiny & Live Desk');
  const [agentOffice, setAgentOffice] = useState('Online / PAN-India Desk');
  const [agentPassword, setAgentPassword] = useState(() => generateStrongTempPassword(12));
  const [addingAgent, setAddingAgent] = useState(false);
  const [agentFormError, setAgentFormError] = useState<string | null>(null);
  const [agentFormSuccess, setAgentFormSuccess] = useState<string | null>(null);

  // Add Admin form state
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [adminDesignation, setAdminDesignation] = useState('Partner / Firm Administrator');
  const [adminPassword, setAdminPassword] = useState(() => generateStrongTempPassword(12));
  const [addingAdmin, setAddingAdmin] = useState(false);
  const [adminFormError, setAdminFormError] = useState<string | null>(null);
  const [adminFormSuccess, setAdminFormSuccess] = useState<string | null>(null);

  const [generatedCreds, setGeneratedCreds] = useState<GeneratedStaffCredentials | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<string | null>(null);

  const activeAgents = useMemo(() => deskAgents.filter((a) => a.active), [deskAgents]);

  // Unified Closed Calls Bin across Desk Leads, Live Chats, and Consultations (with FY Apr–Mar)
  const allClosedCalls = useMemo<ClosedCallItem[]>(() => {
    const items: ClosedCallItem[] = [];

    for (const lead of adminLeads) {
      if (lead.status !== 'resolved') continue;
      const closedTs = lead.resolvedAt ?? lead.updatedAt ?? lead.createdAt;
      const dt = timestampToDate(closedTs) ?? new Date();
      items.push({
        id: `lead_${lead.id}`,
        recordType: 'Desk Lead',
        subject: lead.subject,
        queryDetail: lead.message,
        clientName: lead.fullName,
        clientEmail: lead.email,
        clientPhone: lead.phone,
        agentName: lead.assignedAgentName || 'Admin / Unassigned',
        agentEmail: (lead.assignedAgentEmail || '').toLowerCase(),
        closingComment:
          (lead.closingComment || lead.deskNotes || '').trim() ||
          'Resolved without additional closing comment.',
        closedAt: closedTs ?? null,
        financialYear: getFinancialYearForDate(dt),
      });
    }

    for (const thread of adminThreads) {
      if (thread.status !== 'resolved') continue;
      const closedTs = thread.resolvedAt ?? thread.updatedAt ?? thread.createdAt;
      const dt = timestampToDate(closedTs) ?? new Date();
      items.push({
        id: `thread_${thread.id}`,
        recordType: 'Live Chat',
        subject: thread.subject,
        queryDetail: thread.lastMessagePreview || thread.subject,
        clientName: thread.ownerName,
        clientEmail: thread.ownerEmail,
        clientPhone: thread.ownerPhone || 'N/A',
        agentName: thread.assignedAgentName || 'Admin / Partner Desk',
        agentEmail: (thread.assignedAgentEmail || '').toLowerCase(),
        closingComment:
          (thread.closingComment || '').trim() || 'Live query closed & archived.',
        closedAt: closedTs ?? null,
        financialYear: getFinancialYearForDate(dt),
      });
    }

    for (const bk of adminBookings) {
      if (bk.status !== 'completed') continue;
      const closedTs = bk.updatedAt ?? bk.createdAt;
      const dt = timestampToDate(closedTs) ?? new Date();
      items.push({
        id: `booking_${bk.id}`,
        recordType: 'Consultation',
        subject: `${bk.serviceType} (${bk.city})`,
        queryDetail: bk.notes || `${bk.preferredDate} · ${bk.preferredSlot}`,
        clientName: bk.fullName,
        clientEmail: bk.email,
        clientPhone: bk.phone,
        agentName: bk.assignedAgentName || 'CA Partner Desk',
        agentEmail: (bk.assignedAgentEmail || '').toLowerCase(),
        closingComment:
          bk.notes || `Consultation session completed (${bk.preferredDate} · ${bk.preferredSlot}).`,
        closedAt: closedTs ?? null,
        financialYear: getFinancialYearForDate(dt),
      });
    }

    return items.sort(
      (a, b) => (b.closedAt?.toMillis?.() ?? 0) - (a.closedAt?.toMillis?.() ?? 0),
    );
  }, [adminLeads, adminThreads, adminBookings]);

  const currentFyClosedCount = useMemo(
    () => allClosedCalls.filter((c) => c.financialYear === currentFY).length,
    [allClosedCalls, currentFY],
  );

  // Per-Agent Insight metrics
  const agentInsightRows = useMemo(() => {
    return deskAgents.map((agent) => {
      const emailLower = agent.email.toLowerCase();
      const leads = adminLeads.filter((l) => (l.assignedAgentEmail || '').toLowerCase() === emailLower);
      const threads = adminThreads.filter(
        (t) => (t.assignedAgentEmail || '').toLowerCase() === emailLower,
      );
      const bookings = adminBookings.filter(
        (b) => (b.assignedAgentEmail || '').toLowerCase() === emailLower,
      );

      const dailyCount =
        leads.filter((l) => isWithinTimeWindow(timestampToDate(l.createdAt), 'daily')).length +
        threads.filter((t) => isWithinTimeWindow(timestampToDate(t.createdAt), 'daily')).length;

      const weeklyCount =
        leads.filter((l) => isWithinTimeWindow(timestampToDate(l.createdAt), 'weekly')).length +
        threads.filter((t) => isWithinTimeWindow(timestampToDate(t.createdAt), 'weekly')).length;

      const monthlyCount =
        leads.filter((l) => isWithinTimeWindow(timestampToDate(l.createdAt), 'monthly')).length +
        threads.filter((t) => isWithinTimeWindow(timestampToDate(t.createdAt), 'monthly')).length;

      const openAssigned =
        leads.filter((l) => l.status !== 'resolved').length +
        threads.filter((t) => t.status !== 'resolved').length +
        bookings.filter((b) => b.status === 'pending' || b.status === 'confirmed').length;

      const closedTotal =
        leads.filter((l) => l.status === 'resolved').length +
        threads.filter((t) => t.status === 'resolved').length +
        bookings.filter((b) => b.status === 'completed').length;

      const closedCurrentFy = allClosedCalls.filter(
        (c) => c.agentEmail === emailLower && c.financialYear === currentFY,
      ).length;

      return {
        agent,
        leadsCount: leads.length,
        threadsCount: threads.length,
        bookingsCount: bookings.length,
        dailyCount,
        weeklyCount,
        monthlyCount,
        openAssigned,
        closedTotal,
        closedCurrentFy,
      };
    });
  }, [deskAgents, adminLeads, adminThreads, adminBookings, allClosedCalls, currentFY]);

  const filteredBinItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allClosedCalls.filter((item) => {
      const fyOk = binFyFilter === 'ALL' || item.financialYear === binFyFilter;
      const agentOk = binAgentFilter === 'ALL' || item.agentEmail === binAgentFilter;
      const typeOk = binTypeFilter === 'ALL' || item.recordType === binTypeFilter;
      const qOk =
        !q ||
        item.clientName.toLowerCase().includes(q) ||
        item.clientEmail.toLowerCase().includes(q) ||
        item.clientPhone.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.queryDetail.toLowerCase().includes(q) ||
        item.closingComment.toLowerCase().includes(q) ||
        item.agentName.toLowerCase().includes(q);
      return fyOk && agentOk && typeOk && qOk;
    });
  }, [allClosedCalls, binFyFilter, binAgentFilter, binTypeFilter, searchTerm]);

  // Insights & Analytics calculations
  const serviceInsights = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of SERVICE_TYPES) counts.set(s, 0);
    for (const bk of adminBookings) {
      counts.set(bk.serviceType, (counts.get(bk.serviceType) ?? 0) + 1);
    }
    const total = adminBookings.length || 1;
    return Array.from(counts.entries())
      .map(([service, count]) => ({
        service,
        count,
        pct: Math.round((count / total) * 100),
      }))
      .sort((a, b) => b.count - a.count);
  }, [adminBookings]);

  const officeInsights = useMemo(() => {
    const buckets: Record<string, number> = {
      'Online / Video': 0,
      'Faridabad (Sec 91)': 0,
      'Delhi (Pitampura)': 0,
      'Gaya (Konch, Bihar)': 0,
      'Global / Other Cities': 0,
    };
    for (const bk of adminBookings) {
      const c = bk.city.toLowerCase();
      if (c.includes('faridabad')) buckets['Faridabad (Sec 91)'] += 1;
      else if (c.includes('pitampura') || c.includes('delhi (pitampura'))
        buckets['Delhi (Pitampura)'] += 1;
      else if (c.includes('gaya') || c.includes('konch')) buckets['Gaya (Konch, Bihar)'] += 1;
      else if (c.includes('online')) buckets['Online / Video'] += 1;
      else buckets['Global / Other Cities'] += 1;
    }
    return Object.entries(buckets);
  }, [adminBookings]);

  const filteredBookings = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return adminBookings.filter((bk) => {
      const statusOk = bookingFilter === 'All' || bk.status === bookingFilter;
      const qOk =
        !q ||
        bk.fullName.toLowerCase().includes(q) ||
        bk.email.toLowerCase().includes(q) ||
        bk.phone.toLowerCase().includes(q) ||
        bk.serviceType.toLowerCase().includes(q) ||
        bk.city.toLowerCase().includes(q) ||
        bk.notes.toLowerCase().includes(q);
      return statusOk && qOk;
    });
  }, [adminBookings, bookingFilter, searchTerm]);

  const filteredDocs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return adminDocuments.filter((d) => {
      const statusOk = docFilter === 'All' || d.status === docFilter;
      const qOk =
        !q ||
        d.title.toLowerCase().includes(q) ||
        d.ownerName.toLowerCase().includes(q) ||
        d.ownerEmail.toLowerCase().includes(q) ||
        d.fileName.toLowerCase().includes(q) ||
        d.clientNotes.toLowerCase().includes(q);
      return statusOk && qOk;
    });
  }, [adminDocuments, docFilter, searchTerm]);

  const filteredLeads = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return adminLeads.filter((l) => {
      const statusOk = leadFilter === 'All' || l.status === leadFilter;
      const qOk =
        !q ||
        l.fullName.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        l.phone.toLowerCase().includes(q) ||
        l.subject.toLowerCase().includes(q) ||
        l.message.toLowerCase().includes(q);
      return statusOk && qOk;
    });
  }, [adminLeads, leadFilter, searchTerm]);

  const filteredThreads = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return adminThreads.filter((t) => {
      const statusOk = threadFilter === 'All' || t.status === threadFilter;
      const urgOk = urgencyFilter === 'All' || t.urgency === urgencyFilter;
      const qOk =
        !q ||
        t.subject.toLowerCase().includes(q) ||
        t.ownerName.toLowerCase().includes(q) ||
        t.ownerEmail.toLowerCase().includes(q) ||
        (t.ownerPhone || '').toLowerCase().includes(q);
      return statusOk && urgOk && qOk;
    });
  }, [adminThreads, threadFilter, urgencyFilter, searchTerm]);

  const activeThread =
    filteredThreads.find((t) => t.id === selectedThreadId) ||
    adminThreads.find((t) => t.id === selectedThreadId) ||
    null;

  const handleAgentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAgentFormError(null);
    setAgentFormSuccess(null);
    setResetFeedback(null);

    const cleanName = agentName.trim();
    const cleanEmail = agentEmail.trim().toLowerCase();
    const cleanPhone = agentPhone.trim();
    const cleanPass = agentPassword.trim();
    if (cleanName.length < 2) {
      setAgentFormError('Please enter the Desk Agent full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAgentFormError('Please enter a valid Desk Agent email address.');
      return;
    }
    if (cleanPhone.length < 7) {
      setAgentFormError('Please enter a valid contact phone number.');
      return;
    }
    if (cleanPass.length < 8) {
      setAgentFormError('Temporary password must be at least 8 characters.');
      return;
    }

    setAddingAgent(true);
    const result = await onAddDeskAgent({
      fullName: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      specialization: agentSpec.trim() || 'Live CA Desk & Tax',
      officeLocation: agentOffice,
      customPassword: cleanPass,
    });
    setAddingAgent(false);

    if (result.error) {
      setAgentFormError(result.error);
      return;
    }

    if (result.credentials) {
      setGeneratedCreds(result.credentials);
      setCopiedCreds(false);
    }

    setAgentName('');
    setAgentEmail('');
    setAgentPhone('');
    setAgentPassword(generateStrongTempPassword(12));
    setAgentFormSuccess(
      `Desk Agent ${cleanName} (${cleanEmail}) provisioned. Share the generated credentials below so they can sign in under "CA Desk Agent".`,
    );
  };

  const handleAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAdminFormError(null);
    setAdminFormSuccess(null);
    setResetFeedback(null);

    const cleanName = adminName.trim();
    const cleanEmail = adminEmail.trim().toLowerCase();
    const cleanPhone = adminPhone.trim();
    const cleanPass = adminPassword.trim();

    if (cleanName.length < 2) {
      setAdminFormError('Please enter the Admin full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAdminFormError('Please enter a valid Admin email address.');
      return;
    }
    if (cleanPhone.length < 7) {
      setAdminFormError('Please enter a valid phone / WhatsApp number.');
      return;
    }
    if (cleanPass.length < 8) {
      setAdminFormError('Temporary password must be at least 8 characters.');
      return;
    }

    setAddingAdmin(true);
    const result = await onAddAdminAccount({
      fullName: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      designation: adminDesignation.trim() || 'Partner / Firm Administrator',
      customPassword: cleanPass,
    });
    setAddingAdmin(false);

    if (result.error) {
      setAdminFormError(result.error);
      return;
    }

    if (result.credentials) {
      setGeneratedCreds(result.credentials);
      setCopiedCreds(false);
    }

    setAdminName('');
    setAdminEmail('');
    setAdminPhone('');
    setAdminPassword(generateStrongTempPassword(12));
    setAdminFormSuccess(
      `Admin ${cleanName} (${cleanEmail}) provisioned. Share the generated credentials below so they can sign in under "Admin Login".`,
    );
  };

  const handleCopyCredentials = async () => {
    if (!generatedCreds) return;
    const text = generatedCreds.alreadyExisted
      ? `Portal Access: ${generatedCreds.role}\nLogin Email: ${generatedCreds.email}\nNote: Uses existing account password (or click Forgot / Reset Password on the Portal login page).`
      : `Portal Access: ${generatedCreds.role}\nName: ${generatedCreds.fullName}\nLogin Email: ${generatedCreds.email}\nTemporary Password: ${generatedCreds.password}\nVerification Link Sent: ${generatedCreds.verificationSent ? 'Yes' : 'Check email'}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
    } catch {
      setCopiedCreds(false);
    }
  };

  const handleTriggerStaffReset = async (email: string) => {
    setResetFeedback(null);
    const res = await onSendStaffResetEmail(email);
    if (res.error) {
      setResetFeedback(`Could not send password reset to ${email}: ${res.error}`);
    } else {
      setResetFeedback(`Password reset link sent to ${email}.`);
    }
  };

  const handleSendThreadReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeThread || !replyText.trim()) return;
    setSendingReply(true);
    await onReplyThread(activeThread.id, replyText.trim());
    setReplyText('');
    setSendingReply(false);
  };

  const handleTransferTicket = async (
    kind: 'lead' | 'thread' | 'booking',
    itemId: string,
    targetEmail: string,
    leadObj?: DeskLead,
  ) => {
    setTransferNotice(null);
    const cleanTarget = targetEmail.trim().toLowerCase();
    if (!cleanTarget) {
      setTransferNotice('Please pick a target active Live CA Agent before transferring.');
      return;
    }
    const targetAgent = activeAgents.find((a) => a.email.toLowerCase() === cleanTarget);
    if (kind === 'lead' && leadObj) {
      await onTransferLeadAgent(leadObj, cleanTarget);
    } else if (kind === 'thread') {
      await onAssignThreadAgent(itemId, cleanTarget);
    } else if (kind === 'booking') {
      await onAssignBookingAgent(itemId, cleanTarget);
    }
    setTransferNotice(
      `Ticket transferred to ${targetAgent ? `${targetAgent.fullName} (${cleanTarget})` : cleanTarget}.`,
    );
  };

  return (
    <div className="space-y-6">
      {activeSection !== 'admin-home' && activeSection !== 'admin-agents' && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Showing live Firm Admin records synced with Firestore · Current Financial Year:{' '}
            <strong className="text-[#0B192C]">{currentFY}</strong> ({getFinancialYearRangeLabel(currentFY)})
          </p>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search name, phone, email, subject..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:border-[#0B192C]"
            />
          </div>
        </div>
      )}

      {activeSection === 'admin-home' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
            <div className="bg-[#0B192C] text-white border border-[#1D3557] rounded-xl p-5">
              <p className="text-xs text-[#D9B44A]">Total Consultations</p>
              <p className="font-display text-3xl font-bold tabular-nums mt-1">
                {adminBookings.length}
              </p>
              <p className="text-[11px] text-slate-300 mt-1 tabular-nums">
                {adminBookings.filter((b) => b.status === 'pending').length} pending confirmation
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Total Registered Users</p>
              <p className="font-display text-3xl font-bold text-[#0B192C] tabular-nums mt-1">
                {adminUsers.length}
              </p>
              <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                Verified client &amp; staff accounts
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Total Bookings &amp; Leads</p>
              <p className="font-display text-3xl font-bold text-[#0B192C] tabular-nums mt-1">
                {adminBookings.length + adminLeads.length}
              </p>
              <p className="text-[11px] text-[#9F7512] font-medium mt-1 tabular-nums">
                {adminLeads.filter((l) => !l.assignedAgentEmail).length} unassigned desk leads
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Active Live CA Agents</p>
              <p className="font-display text-3xl font-bold text-[#0B192C] tabular-nums mt-1">
                {activeAgents.length}
              </p>
              <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                {deskAgents.length} provisioned total
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Closed Calls ({currentFY})</p>
              <p className="font-display text-3xl font-bold text-emerald-700 tabular-nums mt-1">
                {currentFyClosedCount}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {getFinancialYearRangeLabel(currentFY)}
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <LayoutDashboard className="w-5 h-5 text-[#9F7512] shrink-0" />
              <div>
                <h3 className="font-display text-base font-bold text-[#0B192C]">
                  Admin Command Shortcuts
                </h3>
                <p className="text-xs text-slate-500">
                  Inspect agent pipelines, transfer open tickets, or open the Financial Year Closed Calls Bin.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateSection('admin-agent-insights')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#132642] cursor-pointer"
              >
                <Users className="w-3.5 h-3.5 text-[#D9B44A]" />
                Agent Insights &amp; Transfers
              </button>
              <button
                type="button"
                onClick={() => onNavigateSection('admin-closed-bin')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C59B27] text-[#07111E] text-xs font-bold hover:bg-[#D9B44A] cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5" />
                Closed Calls Bin ({currentFY})
              </button>
              <button
                type="button"
                onClick={() => onNavigateSection('admin-desk')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-[#0B192C] hover:border-[#C59B27] cursor-pointer"
              >
                <Headset className="w-3.5 h-3.5 text-[#9F7512]" />
                Assign Live Desk Leads
              </button>
              <button
                type="button"
                onClick={() => onNavigateSection('admin-agents')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-[#0B192C] hover:border-[#C59B27] cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5 text-[#9F7512]" />
                Generate Staff Login
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#0B192C]">
                    Consultation Forms by Practice Area
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Real-time demand insights across {adminBookings.length} submitted bookings
                  </p>
                </div>
                <BarChart3 className="w-5 h-5 text-[#9F7512]" />
              </div>

              <div className="space-y-3">
                {serviceInsights.map((row) => (
                  <div key={row.service} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#0B192C]">{row.service}</span>
                      <span className="text-slate-600 tabular-nums">
                        {row.count} bookings ({row.pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0B192C] rounded-full transition-all"
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h3 className="font-display text-lg font-bold text-[#0B192C] pb-2 border-b border-slate-200">
                  Office Visit vs. Online Breakdown
                </h3>
                <div className="space-y-2.5">
                  {officeInsights.map(([label, count]) => (
                    <div
                      key={label}
                      className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-b-0"
                    >
                      <span className="font-medium text-slate-700">{label}</span>
                      <span className="font-bold text-[#0B192C] tabular-nums">{count}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <h3 className="font-display text-lg font-bold text-[#0B192C]">
                  Live CA Desk Lead Funnel
                </h3>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                    <p className="text-slate-500">Unassigned Leads</p>
                    <p className="font-display text-xl font-bold text-[#9F7512] tabular-nums mt-0.5">
                      {adminLeads.filter((l) => !l.assignedAgentEmail).length}
                    </p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                    <p className="text-slate-500">Assigned / Active</p>
                    <p className="font-display text-xl font-bold text-[#0B192C] tabular-nums mt-0.5">
                      {
                        adminLeads.filter(
                          (l) => l.status === 'assigned' || l.status === 'in_progress',
                        ).length
                      }
                    </p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                    <p className="text-slate-500">Resolved Leads</p>
                    <p className="font-display text-xl font-bold text-emerald-700 tabular-nums mt-0.5">
                      {adminLeads.filter((l) => l.status === 'resolved').length}
                    </p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                    <p className="text-slate-500">Portal Docs Logged</p>
                    <p className="font-display text-xl font-bold text-[#0B192C] tabular-nums mt-0.5">
                      {adminDocuments.length}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="font-display text-xl font-bold text-[#0B192C]">
                  Recent Registered Portal Users ({adminUsers.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Clients and registered profiles synced with Firestore.
                </p>
              </div>
              <Users className="w-5 h-5 text-[#9F7512]" />
            </div>
            {adminUsers.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No registered user profiles found yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-4 font-semibold">Name</th>
                      <th className="py-2 pr-4 font-semibold">Email</th>
                      <th className="py-2 pr-4 font-semibold">Entity / Company</th>
                      <th className="py-2 pr-4 font-semibold">Jurisdiction</th>
                      <th className="py-2 font-semibold">Registered</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {adminUsers.slice(0, 8).map((u) => (
                      <tr key={u.uid}>
                        <td className="py-2.5 pr-4 font-semibold text-[#0B192C]">{u.displayName}</td>
                        <td className="py-2.5 pr-4 text-slate-700">{u.email}</td>
                        <td className="py-2.5 pr-4 text-slate-600">{u.companyName || 'Individual'}</td>
                        <td className="py-2.5 pr-4 text-slate-600">{u.city || 'PAN-India'}</td>
                        <td className="py-2.5 text-slate-500 tabular-nums">
                          {formatReadableTs(u.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-200">
              <div>
                <h3 className="font-display text-xl font-bold text-[#0B192C]">
                  Admin Email Alerts &amp; Activity Feed ({adminNotifications.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Default Sender Name:{' '}
                  <strong className="text-[#0B192C]">CA Counsultancy firm</strong> · Every
                  registration, consultation, portal form, and Live CA Desk lead is logged and
                  emailed to Admin.
                </p>
              </div>
              <span
                className={`text-xs font-semibold px-3 py-1.5 rounded-lg border ${
                  smtpConfigured
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                {smtpConfigured === null
                  ? 'Checking Email Relay...'
                  : smtpConfigured
                    ? 'SMTP Auto-Email Active'
                    : 'SMTP Credentials Pending (Logged in Portal)'}
              </span>
            </div>

            {smtpConfigured === false && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 text-xs text-amber-900 leading-relaxed">
                <strong>Outgoing SMTP Setup Note:</strong> To dispatch live emails from{' '}
                <strong className="font-mono">CA Counsultancy firm</strong> directly to{' '}
                <span className="font-mono">Imcaraushanofficial@zohomail.in</span> &amp;{' '}
                <span className="font-mono">imcaraushanofficial@gmail.com</span>, configure{' '}
                <span className="font-mono">SMTP_USER</span>,{' '}
                <span className="font-mono">SMTP_PASS</span>, and{' '}
                <span className="font-mono">SMTP_HOST</span> in your environment Secrets (with
                default <span className="font-mono">SMTP_FROM_NAME=&quot;CA Counsultancy firm&quot;</span>). Until
                then, all alerts appear instantly below with 1-click mailto forwarding.
              </div>
            )}

            {adminNotifications.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No admin notification events recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 max-h-[380px] overflow-y-auto">
                {adminNotifications.map((n) => (
                  <div
                    key={n.id}
                    className="py-3 flex flex-wrap items-start justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5 max-w-2xl">
                      <p className="font-semibold text-[#0B192C]">
                        <span className="text-[#9F7512] uppercase tracking-wider text-[11px] mr-2">
                          {n.eventType.replaceAll('_', ' ')}
                        </span>
                        {n.actorName} ({n.actorEmail}
                        {n.actorPhone ? ` · ${n.actorPhone}` : ''})
                      </p>
                      <p className="text-slate-700">{n.summary}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {formatTs(n.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[11px] font-semibold ${
                          n.emailDispatched ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {n.emailDispatched ? 'Emailed to Admin' : 'Portal Alert Logged'}
                      </span>
                      <a
                        href={`mailto:Imcaraushanofficial@zohomail.in,imcaraushanofficial@gmail.com?subject=${encodeURIComponent(`[CA Counsultancy firm] ${n.eventType}: ${n.actorName}`)}&body=${encodeURIComponent(`Sender: CA Counsultancy firm (${FIRM_NAME})\nName: ${n.actorName}\nEmail: ${n.actorEmail}\nPhone: ${n.actorPhone || 'N/A'}\nSummary: ${n.summary}`)}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-[11px] font-semibold text-[#0B192C] hover:border-[#C59B27]"
                      >
                        <Mail className="w-3 h-3" />
                        Forward
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeSection === 'admin-agent-insights' && (
        <div className="space-y-6">
          {transferNotice && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-5 py-3 text-xs font-medium text-emerald-900 flex items-center justify-between gap-3">
              <span>{transferNotice}</span>
              <button
                type="button"
                onClick={() => setTransferNotice(null)}
                className="underline font-semibold cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-200">
              <div>
                <h3 className="font-display text-xl font-bold text-[#0B192C]">
                  Live CA Agent Performance &amp; Workload Insights
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Track assigned tickets, daily/weekly/monthly query intake, closed deals with
                  closing comments, and transfer tickets across agents.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter insights by Live CA Agent"
                  value={selectedAgentFilter}
                  onChange={(e) => setSelectedAgentFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white font-semibold"
                >
                  <option value="ALL">All Live CA Agents ({deskAgents.length})</option>
                  {deskAgents.map((a) => (
                    <option key={a.email} value={a.email.toLowerCase()}>
                      {a.fullName} ({a.email})
                    </option>
                  ))}
                </select>
                <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                  {(['daily', 'weekly', 'monthly', 'all'] as TimePeriodWindow[]).map((win) => (
                    <button
                      key={win}
                      type="button"
                      onClick={() => setInsightsWindow(win)}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md capitalize cursor-pointer ${
                        insightsWindow === win
                          ? 'bg-[#0B192C] text-white'
                          : 'text-slate-600 hover:text-[#0B192C]'
                      }`}
                    >
                      {win}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {agentInsightRows.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                No Live CA Desk Agents provisioned yet. Add agents in Staff &amp; Logins.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 pr-4 font-semibold">Live CA Agent</th>
                      <th className="py-2.5 pr-4 font-semibold">Status</th>
                      <th className="py-2.5 pr-4 font-semibold">Daily / Weekly / Monthly</th>
                      <th className="py-2.5 pr-4 font-semibold">Open Assigned</th>
                      <th className="py-2.5 pr-4 font-semibold">Closed Total</th>
                      <th className="py-2.5 pr-4 font-semibold">Closed ({currentFY})</th>
                      <th className="py-2.5 font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {agentInsightRows.map((row) => {
                      const emailLower = row.agent.email.toLowerCase();
                      const isSelected = selectedAgentFilter === emailLower;
                      return (
                        <tr
                          key={row.agent.id}
                          className={isSelected ? 'bg-amber-50/50' : undefined}
                        >
                          <td className="py-3 pr-4">
                            <p className="font-bold text-[#0B192C]">{row.agent.fullName}</p>
                            <p className="text-[11px] text-slate-500">
                              {row.agent.email} · {row.agent.officeLocation}
                            </p>
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={`text-[11px] font-semibold ${
                                row.agent.active ? 'text-emerald-700' : 'text-slate-500'
                              }`}
                            >
                              {row.agent.active ? 'Active' : 'Paused'}
                            </span>
                          </td>
                          <td className="py-3 pr-4 font-mono text-[#0B192C]">
                            {row.dailyCount} / {row.weeklyCount} / {row.monthlyCount}
                          </td>
                          <td className="py-3 pr-4 font-semibold text-[#9F7512]">
                            {row.openAssigned}
                          </td>
                          <td className="py-3 pr-4 font-semibold text-[#0B192C]">
                            {row.closedTotal}
                          </td>
                          <td className="py-3 pr-4 font-semibold text-emerald-700">
                            {row.closedCurrentFy}
                          </td>
                          <td className="py-3">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedAgentFilter(isSelected ? 'ALL' : emailLower)
                              }
                              className="px-2.5 py-1 rounded border border-slate-300 text-[11px] font-semibold text-[#0B192C] hover:border-[#C59B27] cursor-pointer"
                            >
                              {isSelected ? 'Show All' : 'Inspect Agent'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setInsightTicketTab('assigned')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    insightTicketTab === 'assigned'
                      ? 'bg-[#0B192C] text-white'
                      : 'border border-slate-300 text-slate-700 hover:border-[#C59B27]'
                  }`}
                >
                  Open &amp; Assigned Tickets (Transfer Enabled)
                </button>
                <button
                  type="button"
                  onClick={() => setInsightTicketTab('closed')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    insightTicketTab === 'closed'
                      ? 'bg-[#0B192C] text-white'
                      : 'border border-slate-300 text-slate-700 hover:border-[#C59B27]'
                  }`}
                >
                  Closed Tickets &amp; Agent Comments
                </button>
              </div>
              <span className="text-xs text-slate-500">
                Agent scope:{' '}
                <strong className="text-[#0B192C]">
                  {selectedAgentFilter === 'ALL' ? 'All Agents' : selectedAgentFilter}
                </strong>
              </span>
            </div>

            {insightTicketTab === 'assigned' ? (
              <div className="space-y-4">
                {adminLeads
                  .filter((l) => {
                    const agentMatch =
                      selectedAgentFilter === 'ALL'
                        ? Boolean(l.assignedAgentEmail)
                        : (l.assignedAgentEmail || '').toLowerCase() === selectedAgentFilter;
                    const openMatch = l.status !== 'resolved';
                    const timeMatch = isWithinTimeWindow(
                      timestampToDate(l.createdAt),
                      insightsWindow,
                    );
                    const q = searchTerm.trim().toLowerCase();
                    const searchMatch =
                      !q ||
                      l.fullName.toLowerCase().includes(q) ||
                      l.subject.toLowerCase().includes(q) ||
                      l.email.toLowerCase().includes(q);
                    return agentMatch && openMatch && timeMatch && searchMatch;
                  })
                  .map((lead) => {
                    const key = `lead_${lead.id}`;
                    const target = transferTargets[key] ?? '';
                    return (
                      <div
                        key={lead.id}
                        className="border border-slate-200 rounded-lg p-4 space-y-3 bg-slate-50/50"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-semibold text-[#9F7512]">
                              Desk Lead · {lead.status} · Assigned to:{' '}
                              <strong className="text-[#0B192C]">
                                {lead.assignedAgentName} ({lead.assignedAgentEmail})
                              </strong>
                            </p>
                            <h4 className="font-display text-base font-bold text-[#0B192C] mt-0.5">
                              {lead.fullName} — {lead.subject}
                            </h4>
                            <p className="text-xs text-slate-600 tabular-nums mt-0.5">
                              {lead.phone} · {lead.email} · Logged {formatTs(lead.createdAt)}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              aria-label={`Transfer lead ${lead.subject} to another agent`}
                              value={target}
                              onChange={(e) =>
                                setTransferTargets((prev) => ({
                                  ...prev,
                                  [key]: e.target.value,
                                }))
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                            >
                              <option value="">Transfer to Agent...</option>
                              {activeAgents
                                .filter(
                                  (a) =>
                                    a.email.toLowerCase() !==
                                    (lead.assignedAgentEmail || '').toLowerCase(),
                                )
                                .map((a) => (
                                  <option key={a.email} value={a.email}>
                                    {a.fullName} ({a.email})
                                  </option>
                                ))}
                            </select>
                            <button
                              type="button"
                              disabled={!target}
                              onClick={() =>
                                void handleTransferTicket('lead', lead.id, target, lead)
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C59B27] text-[#07111E] text-xs font-bold hover:bg-[#D9B44A] disabled:opacity-50 cursor-pointer"
                            >
                              <ArrowRightLeft className="w-3.5 h-3.5" />
                              Transfer Lead
                            </button>
                          </div>
                        </div>
                        <p className="text-xs text-slate-700 bg-white border border-slate-200 rounded p-3">
                          <strong>Query:</strong> {lead.message}
                        </p>
                      </div>
                    );
                  })}

                {adminThreads
                  .filter((t) => {
                    const agentMatch =
                      selectedAgentFilter === 'ALL'
                        ? Boolean(t.assignedAgentEmail)
                        : (t.assignedAgentEmail || '').toLowerCase() === selectedAgentFilter;
                    const openMatch = t.status !== 'resolved';
                    const timeMatch = isWithinTimeWindow(
                      timestampToDate(t.createdAt),
                      insightsWindow,
                    );
                    const q = searchTerm.trim().toLowerCase();
                    const searchMatch =
                      !q ||
                      t.ownerName.toLowerCase().includes(q) ||
                      t.subject.toLowerCase().includes(q);
                    return agentMatch && openMatch && timeMatch && searchMatch;
                  })
                  .map((thread) => {
                    const key = `thread_${thread.id}`;
                    const target = transferTargets[key] ?? '';
                    return (
                      <div
                        key={thread.id}
                        className="border border-slate-200 rounded-lg p-4 space-y-3 bg-slate-50/50"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-semibold text-[#9F7512]">
                              Live Chat · {thread.status} · Assigned to:{' '}
                              <strong className="text-[#0B192C]">
                                {thread.assignedAgentName} ({thread.assignedAgentEmail})
                              </strong>
                            </p>
                            <h4 className="font-display text-base font-bold text-[#0B192C] mt-0.5">
                              {thread.ownerName} — {thread.subject}
                            </h4>
                            <p className="text-xs text-slate-600 tabular-nums mt-0.5">
                              {thread.ownerPhone || 'No phone'} · {thread.ownerEmail}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              aria-label={`Transfer live chat ${thread.subject} to another agent`}
                              value={target}
                              onChange={(e) =>
                                setTransferTargets((prev) => ({
                                  ...prev,
                                  [key]: e.target.value,
                                }))
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                            >
                              <option value="">Transfer to Agent...</option>
                              {activeAgents
                                .filter(
                                  (a) =>
                                    a.email.toLowerCase() !==
                                    (thread.assignedAgentEmail || '').toLowerCase(),
                                )
                                .map((a) => (
                                  <option key={a.email} value={a.email}>
                                    {a.fullName} ({a.email})
                                  </option>
                                ))}
                            </select>
                            <button
                              type="button"
                              disabled={!target}
                              onClick={() =>
                                void handleTransferTicket('thread', thread.id, target)
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C59B27] text-[#07111E] text-xs font-bold hover:bg-[#D9B44A] disabled:opacity-50 cursor-pointer"
                            >
                              <ArrowRightLeft className="w-3.5 h-3.5" />
                              Transfer Chat
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                {adminBookings
                  .filter((b) => {
                    const agentMatch =
                      selectedAgentFilter === 'ALL'
                        ? Boolean(b.assignedAgentEmail)
                        : (b.assignedAgentEmail || '').toLowerCase() === selectedAgentFilter;
                    const openMatch = b.status === 'pending' || b.status === 'confirmed';
                    return agentMatch && openMatch;
                  })
                  .map((bk) => {
                    const key = `bk_${bk.id}`;
                    const target = transferTargets[key] ?? '';
                    return (
                      <div
                        key={bk.id}
                        className="border border-slate-200 rounded-lg p-4 space-y-2 bg-slate-50/50"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-semibold text-[#9F7512]">
                              Consultation Booking · {bk.status} · Assigned to:{' '}
                              <strong className="text-[#0B192C]">
                                {bk.assignedAgentName} ({bk.assignedAgentEmail})
                              </strong>
                            </p>
                            <h4 className="font-display text-base font-bold text-[#0B192C] mt-0.5">
                              {bk.fullName} — {bk.serviceType}
                            </h4>
                            <p className="text-xs text-slate-600 tabular-nums mt-0.5">
                              {bk.preferredDate} · {bk.preferredSlot} · {bk.phone} · {bk.email}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              aria-label={`Transfer consultation ${bk.id} to another agent`}
                              value={target}
                              onChange={(e) =>
                                setTransferTargets((prev) => ({
                                  ...prev,
                                  [key]: e.target.value,
                                }))
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                            >
                              <option value="">Transfer to Agent...</option>
                              {activeAgents
                                .filter(
                                  (a) =>
                                    a.email.toLowerCase() !==
                                    (bk.assignedAgentEmail || '').toLowerCase(),
                                )
                                .map((a) => (
                                  <option key={a.email} value={a.email}>
                                    {a.fullName} ({a.email})
                                  </option>
                                ))}
                            </select>
                            <button
                              type="button"
                              disabled={!target}
                              onClick={() =>
                                void handleTransferTicket('booking', bk.id, target)
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C59B27] text-[#07111E] text-xs font-bold hover:bg-[#D9B44A] disabled:opacity-50 cursor-pointer"
                            >
                              <ArrowRightLeft className="w-3.5 h-3.5" />
                              Transfer Booking
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {allClosedCalls
                  .filter((item) => {
                    const agentMatch =
                      selectedAgentFilter === 'ALL'
                        ? true
                        : item.agentEmail === selectedAgentFilter;
                    const timeMatch = isWithinTimeWindow(
                      timestampToDate(item.closedAt),
                      insightsWindow,
                    );
                    const q = searchTerm.trim().toLowerCase();
                    const searchMatch =
                      !q ||
                      item.clientName.toLowerCase().includes(q) ||
                      item.subject.toLowerCase().includes(q) ||
                      item.closingComment.toLowerCase().includes(q);
                    return agentMatch && timeMatch && searchMatch;
                  })
                  .map((item) => (
                    <div key={item.id} className="py-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-emerald-700">
                          {item.recordType} · Closed ({item.financialYear})
                        </span>
                        <span className="text-slate-500 tabular-nums">
                          Handled by <strong className="text-[#0B192C]">{item.agentName}</strong> ·{' '}
                          {formatReadableTs(item.closedAt)}
                        </span>
                      </div>
                      <h4 className="font-display text-base font-bold text-[#0B192C]">
                        {item.clientName} — {item.subject}
                      </h4>
                      <p className="text-xs text-slate-600 tabular-nums">
                        {item.clientPhone} · {item.clientEmail}
                      </p>
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-1">
                        <p className="text-slate-600">
                          <strong className="text-[#0B192C]">Client Query:</strong> {item.queryDetail}
                        </p>
                        <p className="text-[#0B192C]">
                          <strong className="text-[#9F7512]">Agent Closing Comment:</strong>{' '}
                          {item.closingComment}
                        </p>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeSection === 'admin-closed-bin' && (
        <div className="space-y-6">
          <div className="bg-[#0B192C] text-white border border-[#1D3557] rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#D9B44A]">
                <Archive className="w-4 h-4" />
                Financial Year Closed Calls &amp; Queries Bin (April – March)
              </div>
              <h3 className="font-display text-2xl font-bold text-white">
                {binFyFilter === 'ALL' ? 'All Financial Years' : binFyFilter} ·{' '}
                <span className="tabular-nums">{filteredBinItems.length}</span> Closed Records
              </h3>
              <p className="text-xs text-slate-300">
                {binFyFilter === 'ALL'
                  ? 'Showing every closed lead, chat thread, and completed consultation.'
                  : `Financial Year window: ${getFinancialYearRangeLabel(binFyFilter)} (starts 1 April)`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Select Financial Year"
                value={binFyFilter}
                onChange={(e) => setBinFyFilter(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#132642] border border-[#2B4870] text-xs font-semibold text-white"
              >
                {fyOptions.map((fy) => (
                  <option key={fy} value={fy}>
                    {fy} ({getFinancialYearRangeLabel(fy)})
                  </option>
                ))}
                <option value="ALL">All Financial Years</option>
              </select>

              <select
                aria-label="Filter Closed Bin by Live CA Agent"
                value={binAgentFilter}
                onChange={(e) => setBinAgentFilter(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#132642] border border-[#2B4870] text-xs font-semibold text-white"
              >
                <option value="ALL">All Agents</option>
                {deskAgents.map((a) => (
                  <option key={a.email} value={a.email.toLowerCase()}>
                    {a.fullName}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter Closed Bin by Type"
                value={binTypeFilter}
                onChange={(e) =>
                  setBinTypeFilter(
                    e.target.value as 'ALL' | 'Desk Lead' | 'Live Chat' | 'Consultation',
                  )
                }
                className="px-3 py-2 rounded-lg bg-[#132642] border border-[#2B4870] text-xs font-semibold text-white"
              >
                <option value="ALL">All Types</option>
                <option value="Desk Lead">Desk Leads</option>
                <option value="Live Chat">Live Chats</option>
                <option value="Consultation">Consultations</option>
              </select>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            {filteredBinItems.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <Archive className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-medium text-[#0B192C]">
                  No closed calls found for {binFyFilter === 'ALL' ? 'this filter' : binFyFilter}
                </p>
                <p className="text-xs text-slate-500">
                  Resolved Desk Leads, closed Live Chats, and completed Consultations appear here
                  automatically with agent details and closing comments.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {filteredBinItems.map((item) => (
                  <div key={item.id} className="py-4 space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-[#9F7512]">
                          {item.recordType} · {item.financialYear} ·{' '}
                          <span className="text-slate-500 font-mono tabular-nums font-normal">
                            Closed {formatReadableTs(item.closedAt)}
                          </span>
                        </p>
                        <h4 className="font-display text-lg font-bold text-[#0B192C] mt-0.5">
                          {item.clientName} — {item.subject}
                        </h4>
                        <p className="text-xs text-slate-600 tabular-nums mt-0.5">
                          Phone: <strong className="text-[#0B192C]">{item.clientPhone}</strong> ·
                          Email: <strong className="text-[#0B192C]">{item.clientEmail}</strong>
                        </p>
                      </div>

                      <div className="text-right text-xs">
                        <p className="text-slate-500">Handling Agent</p>
                        <p className="font-bold text-[#0B192C]">{item.agentName}</p>
                        {item.agentEmail && (
                          <p className="text-[11px] text-slate-500">{item.agentEmail}</p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs">
                      <div>
                        <p className="text-[11px] font-semibold text-slate-500">Client Query</p>
                        <p className="text-slate-700 mt-0.5 leading-relaxed">{item.queryDetail}</p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-[#9F7512]">
                          Closing Comment / Resolution Notes
                        </p>
                        <p className="text-[#0B192C] mt-0.5 leading-relaxed">
                          {item.closingComment}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeSection === 'admin-bookings' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h3 className="font-display text-xl font-bold text-[#0B192C]">
                All Consultation Bookings &amp; Entered Details ({filteredBookings.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                View every field submitted by clients, update booking status, and assign sessions to
                Desk Agents.
              </p>
            </div>

            <select
              aria-label="Filter consultation forms by status"
              value={bookingFilter}
              onChange={(e) => setBookingFilter(e.target.value as 'All' | ConsultationStatus)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
            >
              <option value="All">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          {filteredBookings.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              No consultation form entries match your filter.
            </p>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredBookings.map((bk) => {
                const cleanPhone = bk.phone.replace(/[^0-9]/g, '');
                const clientWaUrl = cleanPhone
                  ? `https://wa.me/${cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone}?text=${encodeURIComponent(`Hello ${bk.fullName}, regarding your ${FIRM_NAME} consultation (${bk.serviceType}) on ${bk.preferredDate} at ${bk.preferredSlot}.`)}`
                  : buildWhatsAppUrl(
                      `Consultation Ref ${bk.id} — ${bk.fullName} (${bk.serviceType})`,
                    );

                return (
                  <div key={bk.id} className="py-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-xs text-slate-500 font-mono tabular-nums">
                          Ref {bk.id} · Submitted {formatTs(bk.createdAt)}
                        </p>
                        <h4 className="font-display text-lg font-bold text-[#0B192C] mt-0.5">
                          {bk.fullName} — {bk.serviceType}
                        </h4>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Assign Desk Agent for booking ${bk.fullName}`}
                          value={bk.assignedAgentEmail || ''}
                          onChange={(e) => void onAssignBookingAgent(bk.id, e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                        >
                          <option value="">Unassigned Agent</option>
                          {activeAgents.map((a) => (
                            <option key={a.email} value={a.email}>
                              Agent: {a.fullName}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label={`Set consultation status for ${bk.fullName}`}
                          value={bk.status}
                          onChange={(e) =>
                            void onUpdateBookingStatus(bk.id, e.target.value as ConsultationStatus)
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white font-semibold"
                        >
                          <option value="pending">Pending</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>

                        <a
                          href={clientWaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#132642]"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-[#D9B44A]" />
                          WhatsApp
                        </a>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs">
                      <div>
                        <p className="text-[11px] text-slate-500">Email</p>
                        <p className="font-medium text-[#0B192C] break-all">{bk.email}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Phone / WhatsApp</p>
                        <p className="font-medium text-[#0B192C] tabular-nums">{bk.phone}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Mode / Office Location</p>
                        <p className="font-medium text-[#0B192C]">{bk.city}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Date &amp; Slot</p>
                        <p className="font-medium text-[#0B192C] tabular-nums">
                          {bk.preferredDate} · {bk.preferredSlot}
                        </p>
                      </div>
                      <div className="sm:col-span-2 lg:col-span-3">
                        <p className="text-[11px] text-slate-500">
                          Client Notes / Consultation Brief (Entered)
                        </p>
                        <p className="text-slate-700 mt-0.5 leading-relaxed">
                          {bk.notes || 'No additional notes provided.'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Assigned Desk Agent</p>
                        <p className="font-semibold text-[#9F7512] mt-0.5">
                          {bk.assignedAgentName
                            ? `${bk.assignedAgentName} (${bk.assignedAgentEmail})`
                            : 'Not yet assigned'}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeSection === 'admin-docs' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h3 className="font-display text-xl font-bold text-[#0B192C]">
                Portal Forms &amp; Client Document Submissions ({filteredDocs.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Full metadata, SHA-256 verification checksums, client instructions, and partner
                remarks.
              </p>
            </div>

            <select
              aria-label="Filter portal documents by status"
              value={docFilter}
              onChange={(e) => setDocFilter(e.target.value as 'All' | DocumentStatus)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
            >
              <option value="All">All Statuses</option>
              <option value="submitted">Submitted</option>
              <option value="under_review">Under Review</option>
              <option value="verified">Verified</option>
              <option value="action_required">Action Required</option>
            </select>
          </div>

          {filteredDocs.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              No shared portal documents match your filter.
            </p>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredDocs.map((d) => {
                const draft = remarkDrafts[d.id] ?? d.partnerRemarks;

                return (
                  <div key={d.id} className="py-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-slate-500">
                          {d.ownerName} ({d.ownerEmail}) · {d.category} · {d.assessmentYear} ·
                          Submitted {formatTs(d.createdAt)}
                        </p>
                        <h4 className="font-display text-base font-bold text-[#0B192C] mt-0.5">
                          {d.title}
                        </h4>
                        <p className="text-xs text-slate-500 font-mono mt-0.5">
                          {d.fileName} · {formatFileSize(d.fileSizeBytes)} · {d.mimeType}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => void onDeleteDocument(d)}
                        aria-label={`Delete ${d.title}`}
                        className="text-slate-400 hover:text-red-700 cursor-pointer p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-1 text-xs">
                      <p className="font-mono text-slate-700 break-all">
                        <strong className="text-[#0B192C]">SHA-256:</strong> {d.checksumSha256}
                      </p>
                      <p className="text-slate-700">
                        <strong className="text-[#0B192C]">Client Notes:</strong>{' '}
                        {d.clientNotes || 'None provided.'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        maxLength={500}
                        value={draft}
                        onChange={(e) =>
                          setRemarkDrafts((prev) => ({ ...prev, [d.id]: e.target.value }))
                        }
                        placeholder="Write partner review remarks for client..."
                        className="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-slate-300 text-xs"
                      />
                      <select
                        aria-label={`Set status for ${d.title}`}
                        value={d.status}
                        onChange={(e) =>
                          void onUpdateDocument(d.id, e.target.value as DocumentStatus, draft)
                        }
                        className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white font-semibold"
                      >
                        <option value="submitted">Submitted</option>
                        <option value="under_review">Under Review</option>
                        <option value="verified">Verified</option>
                        <option value="action_required">Action Required</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void onUpdateDocument(d.id, d.status, draft)}
                        className="px-4 py-2 rounded-lg bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#132642] cursor-pointer"
                      >
                        Save Remark
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeSection === 'admin-desk' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-200">
              <div>
                <h3 className="font-display text-xl font-bold text-[#0B192C]">
                  Live CA Desk Leads — One-by-One Agent Assignment ({filteredLeads.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Every Live CA Desk intake captures Name, Phone &amp; Email first. Assign each lead
                  individually to an active Desk Agent below.
                </p>
              </div>
              <select
                aria-label="Filter leads by status"
                value={leadFilter}
                onChange={(e) => setLeadFilter(e.target.value as 'All' | DeskLeadStatus)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
              >
                <option value="All">All Leads</option>
                <option value="new">New (Unassigned)</option>
                <option value="assigned">Assigned</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>

            {filteredLeads.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No Live CA Desk leads match your current filter.
              </p>
            ) : (
              <div className="divide-y divide-slate-200">
                {filteredLeads.map((lead) => {
                  const chosenAgent =
                    leadAssignDrafts[lead.id] ?? lead.assignedAgentEmail ?? '';
                  const cleanWa = lead.phone.replace(/[^0-9]/g, '');
                  const leadWaUrl = cleanWa
                    ? `https://wa.me/${cleanWa.length === 10 ? `91${cleanWa}` : cleanWa}?text=${encodeURIComponent(`Hello ${lead.fullName}, regarding your Live CA Desk query "${lead.subject}" with ${FIRM_NAME}.`)}`
                    : buildWhatsAppUrl(
                        `Live CA Desk Lead ${lead.id}: ${lead.fullName} (${lead.phone})`,
                      );

                  return (
                    <div key={lead.id} className="py-4 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-[#9F7512]">{lead.urgency}</span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-500 font-mono tabular-nums">
                              {lead.source === 'floating_desk' ? 'Widget Desk' : 'Portal Desk'} ·{' '}
                              {formatTs(lead.createdAt)}
                            </span>
                          </div>
                          <h4 className="font-display text-lg font-bold text-[#0B192C] mt-0.5">
                            {lead.fullName} — {lead.subject}
                          </h4>
                          <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                            Phone: <strong className="text-[#0B192C]">{lead.phone}</strong> · Email:{' '}
                            <strong className="text-[#0B192C]">{lead.email}</strong>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`Select Desk Agent for ${lead.fullName}`}
                            value={chosenAgent}
                            onChange={(e) =>
                              setLeadAssignDrafts((prev) => ({
                                ...prev,
                                [lead.id]: e.target.value,
                              }))
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                          >
                            <option value="">Select Desk Agent...</option>
                            {activeAgents.map((a) => (
                              <option key={a.email} value={a.email}>
                                {a.fullName} ({a.email})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => void onAssignLeadAgent(lead, chosenAgent)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C59B27] text-[#07111E] text-xs font-bold hover:bg-[#D9B44A] cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            Assign
                          </button>
                          <select
                            aria-label={`Update lead status for ${lead.fullName}`}
                            value={lead.status}
                            onChange={(e) =>
                              void onUpdateLeadStatus(
                                lead.id,
                                e.target.value as DeskLeadStatus,
                                lead.deskNotes,
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white font-semibold"
                          >
                            <option value="new">New</option>
                            <option value="assigned">Assigned</option>
                            <option value="in_progress">In Progress</option>
                            <option value="resolved">Resolved</option>
                          </select>
                          <a
                            href={leadWaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-[#0B192C] hover:border-[#C59B27]"
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-[#9F7512]" />
                            WhatsApp
                          </a>
                          <button
                            type="button"
                            onClick={() => void onDeleteLead(lead.id)}
                            aria-label={`Delete lead ${lead.fullName}`}
                            className="text-slate-400 hover:text-red-700 p-1 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs space-y-2">
                        <p className="text-slate-700 leading-relaxed">
                          <strong className="text-[#0B192C]">Entered Query:</strong>{' '}
                          {lead.message}
                        </p>
                        <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
                          <span>
                            <strong>Assigned Agent:</strong>{' '}
                            {lead.assignedAgentName
                              ? `${lead.assignedAgentName} (${lead.assignedAgentEmail})`
                              : 'Unassigned'}
                          </span>
                          {lead.transferredBy && (
                            <span>
                              <strong>Last Transferred By:</strong> {lead.transferredBy}
                            </span>
                          )}
                          {lead.threadId && (
                            <button
                              type="button"
                              onClick={() => onSelectThread(lead.threadId)}
                              className="text-[#9F7512] font-semibold hover:underline cursor-pointer"
                            >
                              Open Live Chat Thread ({lead.threadId})
                            </button>
                          )}
                          {lead.deskNotes && (
                            <span>
                              <strong>Agent Notes:</strong> {lead.deskNotes}
                            </span>
                          )}
                          {lead.closingComment && (
                            <span className="text-emerald-800">
                              <strong>Closing Comment:</strong> {lead.closingComment}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <input
                            type="text"
                            maxLength={1000}
                            value={leadClosingDrafts[lead.id] ?? lead.closingComment ?? ''}
                            onChange={(e) =>
                              setLeadClosingDrafts((prev) => ({
                                ...prev,
                                [lead.id]: e.target.value,
                              }))
                            }
                            placeholder="Closing / resolution comment (logged to Closed Calls Bin)..."
                            className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateLeadStatus(
                                lead.id,
                                'resolved',
                                lead.deskNotes,
                                leadClosingDrafts[lead.id] ?? lead.closingComment ?? '',
                              )
                            }
                            className="px-3 py-1.5 rounded bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
                          >
                            Resolve with Comment
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <h3 className="font-display text-lg font-bold text-[#0B192C]">
                  Live Chat Threads ({filteredThreads.length})
                </h3>
                <div className="flex gap-2">
                  <select
                    aria-label="Filter thread status"
                    value={threadFilter}
                    onChange={(e) => setThreadFilter(e.target.value as 'All' | ThreadStatus)}
                    className="px-2 py-1 rounded border border-slate-300 text-[11px] bg-white"
                  >
                    <option value="All">All Status</option>
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                  </select>
                  <select
                    aria-label="Filter thread urgency"
                    value={urgencyFilter}
                    onChange={(e) => setUrgencyFilter(e.target.value as 'All' | ThreadUrgency)}
                    className="px-2 py-1 rounded border border-slate-300 text-[11px] bg-white"
                  >
                    <option value="All">All Urgency</option>
                    <option value="Deadline Today">Deadline Today</option>
                    <option value="Urgent Scrutiny / Notice">Urgent Scrutiny</option>
                    <option value="Standard Query">Standard</option>
                  </select>
                </div>
              </div>

              {filteredThreads.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No matching live chat threads found.
                </p>
              ) : (
                <div className="space-y-2 max-h-[420px] overflow-y-auto">
                  {filteredThreads.map((thread) => (
                    <button
                      key={thread.id}
                      type="button"
                      onClick={() => onSelectThread(thread.id)}
                      className={`w-full text-left rounded-lg border p-3.5 transition-colors cursor-pointer ${
                        selectedThreadId === thread.id
                          ? 'bg-[#0B192C] text-white border-[#0B192C]'
                          : 'bg-slate-50 text-slate-900 border-slate-200 hover:border-[#C59B27]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span
                          className={`font-semibold ${
                            selectedThreadId === thread.id ? 'text-[#D9B44A]' : 'text-[#9F7512]'
                          }`}
                        >
                          {thread.urgency}
                        </span>
                        <span className="capitalize opacity-80">{thread.status}</span>
                      </div>
                      <p className="text-xs font-bold mt-1 truncate">{thread.subject}</p>
                      <p className="text-[11px] opacity-75 truncate mt-0.5">
                        {thread.ownerName} {thread.ownerPhone ? `· ${thread.ownerPhone}` : ''} ·{' '}
                        {thread.ownerEmail}
                      </p>
                      <p className="text-[11px] opacity-80 truncate mt-1">
                        {thread.assignedAgentName
                          ? `Agent: ${thread.assignedAgentName} — `
                          : ''}
                        {thread.lastMessagePreview}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col min-h-[460px]">
              {!activeThread ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
                  <Headset className="w-9 h-9 text-slate-300 mb-3" />
                  <p className="font-display text-lg font-bold text-[#0B192C]">
                    Select a Conversation Thread
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm">
                    Pick a live thread from the left list to assign a Desk Agent, update status, or
                    reply in real time.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-4 mb-4 border-b border-slate-200">
                    <div>
                      <p className="text-xs text-[#9F7512] font-semibold">
                        {activeThread.urgency} · {activeThread.ownerName} ({activeThread.ownerEmail}
                        {activeThread.ownerPhone ? ` · ${activeThread.ownerPhone}` : ''})
                      </p>
                      <h4 className="font-display text-xl font-bold text-[#0B192C] mt-0.5">
                        {activeThread.subject}
                      </h4>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Assign thread to Desk Agent"
                        value={activeThread.assignedAgentEmail || ''}
                        onChange={(e) => void onAssignThreadAgent(activeThread.id, e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                      >
                        <option value="">Unassigned Agent</option>
                        {activeAgents.map((a) => (
                          <option key={a.email} value={a.email}>
                            Agent: {a.fullName}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label="Update live desk thread status"
                        value={activeThread.status}
                        onChange={(e) =>
                          void onUpdateThreadStatus(
                            activeThread.id,
                            e.target.value as ThreadStatus,
                            threadClosingDrafts[activeThread.id] ?? activeThread.closingComment ?? '',
                          )
                        }
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white font-semibold"
                      >
                        <option value="open">Open</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    </div>
                  </div>

                  <div className="mb-3 flex flex-wrap items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                    <input
                      type="text"
                      maxLength={1000}
                      value={
                        threadClosingDrafts[activeThread.id] ?? activeThread.closingComment ?? ''
                      }
                      onChange={(e) =>
                        setThreadClosingDrafts((prev) => ({
                          ...prev,
                          [activeThread.id]: e.target.value,
                        }))
                      }
                      placeholder="Closing comment when resolving this thread..."
                      className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateThreadStatus(
                          activeThread.id,
                          'resolved',
                          threadClosingDrafts[activeThread.id] ?? activeThread.closingComment ?? '',
                        )
                      }
                      className="px-3 py-1.5 rounded bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
                    >
                      Close Thread
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-3 mb-4 max-h-[300px] pr-1">
                    {threadMessages.map((msg) => {
                      const isPartnerMsg = msg.senderRole === 'partner';
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${
                            isPartnerMsg ? 'items-end' : 'items-start'
                          }`}
                        >
                          <span className="text-[11px] text-slate-500 mb-1">
                            {msg.senderName} ·{' '}
                            {isPartnerMsg ? 'CA Partner / Desk' : 'Client'}
                          </span>
                          <div
                            className={`max-w-[85%] rounded-lg px-4 py-2.5 text-xs leading-relaxed ${
                              isPartnerMsg
                                ? 'bg-[#0B192C] text-white'
                                : 'bg-slate-100 text-slate-900 border border-slate-200'
                            }`}
                          >
                            {msg.body}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={handleSendThreadReply}
                    className="pt-3 border-t border-slate-200 flex items-center gap-2"
                  >
                    <input
                      type="text"
                      maxLength={1500}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Send official CA Partner reply..."
                      className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0B192C]"
                    />
                    <button
                      type="submit"
                      disabled={sendingReply || !replyText.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#132642] disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {activeSection === 'admin-agents' && (
        <div className="space-y-8">
          {generatedCreds && (
            <div className="bg-[#0B192C] text-white border border-[#C59B27] rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <KeyRound className="w-5 h-5 text-[#D9B44A] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-[#D9B44A]">
                      {generatedCreds.role} Login Credentials Generated
                    </p>
                    <h4 className="font-display text-lg font-bold text-white mt-0.5">
                      {generatedCreds.fullName} ({generatedCreds.email})
                    </h4>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyCredentials()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C59B27] text-[#07111E] text-xs font-bold hover:bg-[#D9B44A] cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedCreds ? 'Copied Credentials' : 'Copy Login Details'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleTriggerStaffReset(generatedCreds.email)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-500 text-xs font-semibold text-white hover:border-[#D9B44A] cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#D9B44A]" />
                    Send Reset Email
                  </button>
                  <button
                    type="button"
                    onClick={() => setGeneratedCreds(null)}
                    className="px-3 py-2 rounded-lg text-xs text-slate-300 hover:text-white cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#10233D] border border-[#1D3557] rounded-lg p-4 text-xs">
                <div>
                  <span className="text-slate-400 block">Login Email</span>
                  <span className="font-mono font-semibold text-white">{generatedCreds.email}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Temporary Password</span>
                  <span className="font-mono font-semibold text-[#D9B44A]">
                    {generatedCreds.password}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Email Verification</span>
                  <span className="font-semibold text-emerald-300">
                    {generatedCreds.alreadyExisted
                      ? 'Existing Firebase account linked (use existing password or Send Reset Email)'
                      : generatedCreds.verificationSent
                        ? 'Verification email dispatched'
                        : 'Pending first verification'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {resetFeedback && (
            <div className="bg-white border border-slate-200 rounded-xl px-5 py-3 text-xs font-medium text-[#0B192C]">
              {resetFeedback}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleAgentSubmit}
              noValidate
              className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
                <UserPlus className="w-5 h-5 text-[#9F7512]" />
                <div>
                  <h3 className="font-display text-xl font-bold text-[#0B192C]">
                    Add &amp; Generate Live CA Desk Agent Login
                  </h3>
                  <p className="text-xs text-slate-500">
                    Self-registration is disabled. Generate credentials for authorized Desk Agents.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="agent-name" className="block text-xs font-semibold text-[#0B192C] mb-1">
                    Agent Full Name *
                  </label>
                  <input
                    id="agent-name"
                    type="text"
                    required
                    maxLength={100}
                    value={agentName}
                    onChange={(e) => setAgentName(e.target.value)}
                    placeholder="e.g. CA Ananya Verma"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
                <div>
                  <label htmlFor="agent-phone" className="block text-xs font-semibold text-[#0B192C] mb-1">
                    Phone / WhatsApp *
                  </label>
                  <input
                    id="agent-phone"
                    type="tel"
                    required
                    maxLength={20}
                    value={agentPhone}
                    onChange={(e) => setAgentPhone(e.target.value)}
                    placeholder="+91 98100 00000"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm tabular-nums focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="agent-email" className="block text-xs font-semibold text-[#0B192C] mb-1">
                  Agent Login Email *
                </label>
                <input
                  id="agent-email"
                  type="email"
                  required
                  maxLength={120}
                  value={agentEmail}
                  onChange={(e) => setAgentEmail(e.target.value)}
                  placeholder="agent@firm.in"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0B192C]"
                />
              </div>

              <div>
                <label htmlFor="agent-password" className="block text-xs font-semibold text-[#0B192C] mb-1">
                  Generated / Temporary Password *
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="agent-password"
                    type="text"
                    required
                    minLength={8}
                    maxLength={64}
                    value={agentPassword}
                    onChange={(e) => setAgentPassword(e.target.value)}
                    className="flex-1 px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:border-[#0B192C]"
                  />
                  <button
                    type="button"
                    onClick={() => setAgentPassword(generateStrongTempPassword(12))}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-[#0B192C] hover:border-[#C59B27] cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Generate
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="agent-spec" className="block text-xs font-semibold text-[#0B192C] mb-1">
                    Practice Specialization
                  </label>
                  <input
                    id="agent-spec"
                    type="text"
                    maxLength={100}
                    value={agentSpec}
                    onChange={(e) => setAgentSpec(e.target.value)}
                    placeholder="e.g. UAE/UK Tax & GST Scrutiny"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
                <div>
                  <label htmlFor="agent-office" className="block text-xs font-semibold text-[#0B192C] mb-1">
                    Assigned Office / Desk
                  </label>
                  <select
                    id="agent-office"
                    value={agentOffice}
                    onChange={(e) => setAgentOffice(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#0B192C]"
                  >
                    <option value="Online / PAN-India Desk">Online / PAN-India Desk</option>
                    {OFFICE_LOCATIONS.map((o) => (
                      <option key={o.id} value={o.cityTitle}>
                        {o.cityTitle}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {agentFormError && (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {agentFormError}
                </p>
              )}
              {agentFormSuccess && (
                <p className="text-xs font-medium text-emerald-700">{agentFormSuccess}</p>
              )}

              <button
                type="submit"
                disabled={addingAgent}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B192C] text-white text-sm font-semibold hover:bg-[#132642] disabled:opacity-60 cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-[#D9B44A]" />
                {addingAgent ? 'Provisioning Desk Agent Login...' : 'Create Desk Agent & Generate Login'}
              </button>
            </form>

            <form
              onSubmit={handleAdminSubmit}
              noValidate
              className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
                <ShieldCheck className="w-5 h-5 text-[#9F7512]" />
                <div>
                  <h3 className="font-display text-xl font-bold text-[#0B192C]">
                    Add &amp; Generate Admin Login
                  </h3>
                  <p className="text-xs text-slate-500">
                    Provision partner/manager Admin accounts with full console &amp; lead control.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="admin-name" className="block text-xs font-semibold text-[#0B192C] mb-1">
                    Admin Full Name *
                  </label>
                  <input
                    id="admin-name"
                    type="text"
                    required
                    maxLength={100}
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="e.g. CA Vikram Sharma"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
                <div>
                  <label htmlFor="admin-phone" className="block text-xs font-semibold text-[#0B192C] mb-1">
                    Phone / WhatsApp *
                  </label>
                  <input
                    id="admin-phone"
                    type="tel"
                    required
                    maxLength={20}
                    value={adminPhone}
                    onChange={(e) => setAdminPhone(e.target.value)}
                    placeholder="+91 98100 00000"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm tabular-nums focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="admin-email" className="block text-xs font-semibold text-[#0B192C] mb-1">
                  Admin Login Email *
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  maxLength={120}
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="partner@firm.in"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0B192C]"
                />
              </div>

              <div>
                <label htmlFor="admin-password" className="block text-xs font-semibold text-[#0B192C] mb-1">
                  Generated / Temporary Password *
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="admin-password"
                    type="text"
                    required
                    minLength={8}
                    maxLength={64}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    className="flex-1 px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:border-[#0B192C]"
                  />
                  <button
                    type="button"
                    onClick={() => setAdminPassword(generateStrongTempPassword(12))}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-[#0B192C] hover:border-[#C59B27] cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Generate
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="admin-designation" className="block text-xs font-semibold text-[#0B192C] mb-1">
                  Partner / Admin Designation
                </label>
                <input
                  id="admin-designation"
                  type="text"
                  maxLength={100}
                  value={adminDesignation}
                  onChange={(e) => setAdminDesignation(e.target.value)}
                  placeholder="Partner / Firm Administrator"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0B192C]"
                />
              </div>

              {adminFormError && (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {adminFormError}
                </p>
              )}
              {adminFormSuccess && (
                <p className="text-xs font-medium text-emerald-700">{adminFormSuccess}</p>
              )}

              <button
                type="submit"
                disabled={addingAdmin}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#C59B27] text-[#07111E] text-sm font-bold hover:bg-[#D9B44A] disabled:opacity-60 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                {addingAdmin ? 'Provisioning Admin Login...' : 'Create Admin & Generate Login'}
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#0B192C]">
                    Registered CA Desk Agents ({deskAgents.length})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Activate, reset password, or remove Live CA Desk Agent logins.
                  </p>
                </div>
                <Users className="w-5 h-5 text-[#9F7512]" />
              </div>

              {deskAgents.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <Headset className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-sm font-medium text-[#0B192C]">No Desk Agents provisioned yet</p>
                  <p className="text-xs text-slate-500">
                    Use the Desk Agent login generator above to create an agent account.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {deskAgents.map((agent) => {
                    const assignedLeadsCount = adminLeads.filter(
                      (l) => l.assignedAgentEmail === agent.email,
                    ).length;
                    const assignedThreadsCount = adminThreads.filter(
                      (t) => (t.assignedAgentEmail || '').toLowerCase() === agent.email,
                    ).length;
                    const assignedBookingsCount = adminBookings.filter(
                      (b) => (b.assignedAgentEmail || '').toLowerCase() === agent.email,
                    ).length;

                    return (
                      <div key={agent.id} className="py-4 space-y-2.5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-display text-base font-bold text-[#0B192C]">
                                {agent.fullName}
                              </h4>
                              <span
                                className={`text-[11px] font-semibold ${
                                  agent.active ? 'text-emerald-700' : 'text-slate-500'
                                }`}
                              >
                                {agent.active ? '· Active' : '· Paused'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 mt-0.5">
                              {agent.email} · <span className="tabular-nums">{agent.phone}</span>
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {agent.specialization} · {agent.officeLocation}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleTriggerStaffReset(agent.email)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-[#0B192C] hover:border-[#C59B27] cursor-pointer"
                            >
                              <Mail className="w-3.5 h-3.5 text-[#9F7512]" />
                              Send Reset
                            </button>
                            <button
                              type="button"
                              onClick={() => void onToggleDeskAgentActive(agent)}
                              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-[#0B192C] hover:border-[#C59B27] cursor-pointer"
                            >
                              {agent.active ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDeleteDeskAgent(agent.email)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-red-700 hover:border-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Remove
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2 tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#9F7512]" />
                            {assignedLeadsCount} Desk Leads
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Headset className="w-3.5 h-3.5 text-[#9F7512]" />
                            {assignedThreadsCount} Live Queries
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3.5 h-3.5 text-[#9F7512]" />
                            {assignedBookingsCount} Bookings
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#0B192C]">
                    Authorized Admin Accounts ({rootAdminEmails.length + adminAccounts.length})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Root Partner Admins (protected) plus Admin logins created by you.
                  </p>
                </div>
                <ShieldCheck className="w-5 h-5 text-[#9F7512]" />
              </div>

              <div className="divide-y divide-slate-200">
                {rootAdminEmails.map((rootEmail) => (
                  <div key={rootEmail} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-display text-sm font-bold text-[#0B192C]">{rootEmail}</h4>
                        <span className="text-[11px] font-semibold text-[#9F7512]">
                          · Root Partner Admin
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Protected primary administrator login
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleTriggerStaffReset(rootEmail)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-[#0B192C] hover:border-[#C59B27] cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5 text-[#9F7512]" />
                      Send Reset
                    </button>
                  </div>
                ))}

                {adminAccounts.map((adminAcc) => (
                  <div key={adminAcc.id} className="py-4 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-display text-base font-bold text-[#0B192C]">
                            {adminAcc.fullName}
                          </h4>
                          <span
                            className={`text-[11px] font-semibold ${
                              adminAcc.active ? 'text-emerald-700' : 'text-slate-500'
                            }`}
                          >
                            {adminAcc.active ? '· Active Admin' : '· Paused'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {adminAcc.email} · <span className="tabular-nums">{adminAcc.phone}</span>
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">{adminAcc.designation}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleTriggerStaffReset(adminAcc.email)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-[#0B192C] hover:border-[#C59B27] cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5 text-[#9F7512]" />
                          Send Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => void onToggleAdminAccountActive(adminAcc)}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-[#0B192C] hover:border-[#C59B27] cursor-pointer"
                        >
                          {adminAcc.active ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteAdminAccount(adminAcc.email)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-red-700 hover:border-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
