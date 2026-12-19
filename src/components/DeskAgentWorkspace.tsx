import { useMemo, useState, type FormEvent } from 'react';
import {
  Archive,
  ArrowRightLeft,
  CalendarCheck,
  CheckCircle2,
  Headset,
  LayoutDashboard,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { Timestamp } from 'firebase/firestore';
import type {
  ConsultationBooking,
  ConsultationStatus,
  DeskAgent,
  DeskLead,
  DeskLeadStatus,
  SupportMessage,
  SupportThread,
  ThreadStatus,
} from '@/src/types/firm';
import { FIRM_NAME, buildWhatsAppUrl } from '@/src/data/firmData';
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

export type DeskSectionTab =
  | 'desk-home'
  | 'desk-leads'
  | 'desk-queries'
  | 'desk-closed'
  | 'desk-bookings';

interface DeskAgentWorkspaceProps {
  agent: DeskAgent;
  availableAgents: DeskAgent[];
  activeSection: DeskSectionTab;
  assignedLeads: DeskLead[];
  assignedThreads: SupportThread[];
  assignedBookings: ConsultationBooking[];
  selectedThreadId: string | null;
  threadMessages: SupportMessage[];
  onSwitchSection: (section: DeskSectionTab) => void;
  onSelectThread: (threadId: string | null) => void;
  onUpdateLead: (
    leadId: string,
    status: DeskLeadStatus,
    deskNotes: string,
    closingComment?: string,
  ) => Promise<void>;
  onTransferLead: (
    lead: DeskLead,
    targetAgentEmail: string,
    transferNote: string,
  ) => Promise<void>;
  onReplyThread: (threadId: string, body: string) => Promise<void>;
  onUpdateThreadStatus: (
    threadId: string,
    status: ThreadStatus,
    closingComment?: string,
  ) => Promise<void>;
  onTransferThread: (thread: SupportThread, targetAgentEmail: string) => Promise<void>;
  onUpdateBookingStatus: (bookingId: string, status: ConsultationStatus) => Promise<void>;
  onTransferBooking: (booking: ConsultationBooking, targetAgentEmail: string) => Promise<void>;
}

interface AgentClosedDeal {
  id: string;
  recordType: 'Desk Lead' | 'Live Chat' | 'Consultation';
  subject: string;
  queryDetail: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  closingComment: string;
  closedAt: Timestamp | null;
  financialYear: string;
}

export function DeskAgentWorkspace({
  agent,
  availableAgents,
  activeSection,
  assignedLeads,
  assignedThreads,
  assignedBookings,
  selectedThreadId,
  threadMessages,
  onSwitchSection,
  onSelectThread,
  onUpdateLead,
  onTransferLead,
  onReplyThread,
  onUpdateThreadStatus,
  onTransferThread,
  onUpdateBookingStatus,
  onTransferBooking,
}: DeskAgentWorkspaceProps) {
  const currentFY = useMemo(() => getCurrentFinancialYear(), []);
  const fyOptions = useMemo(() => getRecentFinancialYears(4), []);

  const [periodWindow, setPeriodWindow] = useState<TimePeriodWindow>('all');
  const [closedFyFilter, setClosedFyFilter] = useState<string>(currentFY);
  const [closedSearch, setClosedSearch] = useState('');

  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [closingDrafts, setClosingDrafts] = useState<Record<string, string>>({});
  const [threadClosingDrafts, setThreadClosingDrafts] = useState<Record<string, string>>({});
  const [transferTargets, setTransferTargets] = useState<Record<string, string>>({});
  const [transferNotes, setTransferNotes] = useState<Record<string, string>>({});
  const [transferFeedback, setTransferFeedback] = useState<string | null>(null);

  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const otherActiveAgents = useMemo(
    () =>
      availableAgents.filter(
        (a) => a.active && a.email.toLowerCase() !== agent.email.toLowerCase(),
      ),
    [availableAgents, agent.email],
  );

  const activeThread = assignedThreads.find((t) => t.id === selectedThreadId) || null;

  // Compute Daily / Weekly / Monthly / Total Assigned / Closed FY metrics
  const metrics = useMemo(() => {
    const leadDaily = assignedLeads.filter((l) =>
      isWithinTimeWindow(timestampToDate(l.createdAt), 'daily'),
    ).length;
    const leadWeekly = assignedLeads.filter((l) =>
      isWithinTimeWindow(timestampToDate(l.createdAt), 'weekly'),
    ).length;
    const leadMonthly = assignedLeads.filter((l) =>
      isWithinTimeWindow(timestampToDate(l.createdAt), 'monthly'),
    ).length;

    const threadDaily = assignedThreads.filter((t) =>
      isWithinTimeWindow(timestampToDate(t.createdAt), 'daily'),
    ).length;
    const threadWeekly = assignedThreads.filter((t) =>
      isWithinTimeWindow(timestampToDate(t.createdAt), 'weekly'),
    ).length;
    const threadMonthly = assignedThreads.filter((t) =>
      isWithinTimeWindow(timestampToDate(t.createdAt), 'monthly'),
    ).length;

    const bookingDaily = assignedBookings.filter((b) =>
      isWithinTimeWindow(timestampToDate(b.createdAt), 'daily'),
    ).length;
    const bookingWeekly = assignedBookings.filter((b) =>
      isWithinTimeWindow(timestampToDate(b.createdAt), 'weekly'),
    ).length;
    const bookingMonthly = assignedBookings.filter((b) =>
      isWithinTimeWindow(timestampToDate(b.createdAt), 'monthly'),
    ).length;

    const totalAssignedTickets =
      assignedLeads.length + assignedThreads.length + assignedBookings.length;

    const openAssignedTickets =
      assignedLeads.filter((l) => l.status !== 'resolved').length +
      assignedThreads.filter((t) => t.status !== 'resolved').length +
      assignedBookings.filter((b) => b.status === 'pending' || b.status === 'confirmed').length;

    return {
      dailyTotal: leadDaily + threadDaily + bookingDaily,
      weeklyTotal: leadWeekly + threadWeekly + bookingWeekly,
      monthlyTotal: leadMonthly + threadMonthly + bookingMonthly,
      totalAssignedTickets,
      openAssignedTickets,
    };
  }, [assignedLeads, assignedThreads, assignedBookings]);

  const closedDeals = useMemo<AgentClosedDeal[]>(() => {
    const items: AgentClosedDeal[] = [];

    for (const l of assignedLeads) {
      if (l.status !== 'resolved') continue;
      const closedTs = l.resolvedAt ?? l.updatedAt ?? l.createdAt;
      const dt = timestampToDate(closedTs) ?? new Date();
      items.push({
        id: `lead_${l.id}`,
        recordType: 'Desk Lead',
        subject: l.subject,
        queryDetail: l.message,
        clientName: l.fullName,
        clientEmail: l.email,
        clientPhone: l.phone,
        closingComment:
          (l.closingComment || l.deskNotes || '').trim() ||
          'Resolved without additional closing comment.',
        closedAt: closedTs ?? null,
        financialYear: getFinancialYearForDate(dt),
      });
    }

    for (const t of assignedThreads) {
      if (t.status !== 'resolved') continue;
      const closedTs = t.resolvedAt ?? t.updatedAt ?? t.createdAt;
      const dt = timestampToDate(closedTs) ?? new Date();
      items.push({
        id: `thread_${t.id}`,
        recordType: 'Live Chat',
        subject: t.subject,
        queryDetail: t.lastMessagePreview || t.subject,
        clientName: t.ownerName,
        clientEmail: t.ownerEmail,
        clientPhone: t.ownerPhone || 'N/A',
        closingComment: (t.closingComment || '').trim() || 'Live query closed.',
        closedAt: closedTs ?? null,
        financialYear: getFinancialYearForDate(dt),
      });
    }

    for (const bk of assignedBookings) {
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
        closingComment:
          bk.notes || `Consultation session completed (${bk.preferredDate} · ${bk.preferredSlot}).`,
        closedAt: closedTs ?? null,
        financialYear: getFinancialYearForDate(dt),
      });
    }

    return items.sort(
      (a, b) => (b.closedAt?.toMillis?.() ?? 0) - (a.closedAt?.toMillis?.() ?? 0),
    );
  }, [assignedLeads, assignedThreads, assignedBookings]);

  const currentFyClosedCount = useMemo(
    () => closedDeals.filter((d) => d.financialYear === currentFY).length,
    [closedDeals, currentFY],
  );

  const filteredClosedDeals = useMemo(() => {
    const q = closedSearch.trim().toLowerCase();
    return closedDeals.filter((d) => {
      const fyOk = closedFyFilter === 'ALL' || d.financialYear === closedFyFilter;
      const qOk =
        !q ||
        d.clientName.toLowerCase().includes(q) ||
        d.clientEmail.toLowerCase().includes(q) ||
        d.subject.toLowerCase().includes(q) ||
        d.closingComment.toLowerCase().includes(q);
      return fyOk && qOk;
    });
  }, [closedDeals, closedFyFilter, closedSearch]);

  const filteredHomeLeads = useMemo(
    () =>
      assignedLeads.filter((l) =>
        isWithinTimeWindow(timestampToDate(l.createdAt), periodWindow),
      ),
    [assignedLeads, periodWindow],
  );

  const filteredHomeThreads = useMemo(
    () =>
      assignedThreads.filter((t) =>
        isWithinTimeWindow(timestampToDate(t.createdAt), periodWindow),
      ),
    [assignedThreads, periodWindow],
  );

  const handleSendReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeThread || !replyText.trim()) return;
    setSendingReply(true);
    await onReplyThread(activeThread.id, replyText.trim());
    setReplyText('');
    setSendingReply(false);
  };

  const handleLeadTransferSubmit = async (lead: DeskLead) => {
    setTransferFeedback(null);
    const targetEmail = (transferTargets[`lead_${lead.id}`] || '').trim().toLowerCase();
    if (!targetEmail) {
      setTransferFeedback('Select another active Live CA Agent to transfer this ticket.');
      return;
    }
    const target = otherActiveAgents.find((a) => a.email.toLowerCase() === targetEmail);
    await onTransferLead(lead, targetEmail, transferNotes[`lead_${lead.id}`] || '');
    setTransferTargets((prev) => ({ ...prev, [`lead_${lead.id}`]: '' }));
    setTransferNotes((prev) => ({ ...prev, [`lead_${lead.id}`]: '' }));
    setTransferFeedback(
      `Ticket "${lead.subject}" transferred to ${target ? target.fullName : targetEmail}.`,
    );
  };

  const handleThreadTransferSubmit = async (thread: SupportThread) => {
    setTransferFeedback(null);
    const targetEmail = (transferTargets[`thread_${thread.id}`] || '').trim().toLowerCase();
    if (!targetEmail) {
      setTransferFeedback('Select another active Live CA Agent to transfer this live query.');
      return;
    }
    const target = otherActiveAgents.find((a) => a.email.toLowerCase() === targetEmail);
    await onTransferThread(thread, targetEmail);
    setTransferTargets((prev) => ({ ...prev, [`thread_${thread.id}`]: '' }));
    setTransferFeedback(
      `Live query "${thread.subject}" transferred to ${target ? target.fullName : targetEmail}.`,
    );
  };

  const handleBookingTransferSubmit = async (bk: ConsultationBooking) => {
    setTransferFeedback(null);
    const targetEmail = (transferTargets[`bk_${bk.id}`] || '').trim().toLowerCase();
    if (!targetEmail) {
      setTransferFeedback('Select another active Live CA Agent to transfer this booking.');
      return;
    }
    const target = otherActiveAgents.find((a) => a.email.toLowerCase() === targetEmail);
    await onTransferBooking(bk, targetEmail);
    setTransferTargets((prev) => ({ ...prev, [`bk_${bk.id}`]: '' }));
    setTransferFeedback(
      `Consultation for ${bk.fullName} transferred to ${target ? target.fullName : targetEmail}.`,
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#0B192C] text-white border border-[#1D3557] rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-6 space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#D9B44A]">
            <ShieldCheck className="w-4 h-4" />
            Live CA Desk Agent Profile · {currentFY} ({getFinancialYearRangeLabel(currentFY)})
          </div>
          <h2 className="font-display text-2xl font-bold text-white">{agent.fullName}</h2>
          <p className="text-xs text-slate-300">{agent.specialization}</p>
          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[#D9B44A]" />
              {agent.email}
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Phone className="w-3.5 h-3.5 text-[#D9B44A]" />
              {agent.phone}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#D9B44A]" />
              {agent.officeLocation}
            </span>
          </div>
        </div>

        <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-[#132642] border border-[#1D3557] rounded-lg p-3.5">
            <p className="text-[11px] text-slate-300">Assigned Tickets</p>
            <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
              {metrics.totalAssignedTickets}
            </p>
            <p className="text-[10px] text-[#D9B44A] tabular-nums">
              {metrics.openAssignedTickets} open
            </p>
          </div>
          <div className="bg-[#132642] border border-[#1D3557] rounded-lg p-3.5">
            <p className="text-[11px] text-slate-300">Closed ({currentFY})</p>
            <p className="font-display text-2xl font-bold text-emerald-300 tabular-nums mt-1">
              {currentFyClosedCount}
            </p>
            <p className="text-[10px] text-slate-400">Starts April</p>
          </div>
          <div className="bg-[#132642] border border-[#1D3557] rounded-lg p-3.5">
            <p className="text-[11px] text-slate-300">Total Closed</p>
            <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
              {closedDeals.length}
            </p>
            <p className="text-[10px] text-slate-400">All deals</p>
          </div>
          <div className="bg-[#132642] border border-[#1D3557] rounded-lg p-3.5">
            <p className="text-[11px] text-slate-300">Monthly Queries</p>
            <p className="font-display text-2xl font-bold text-[#D9B44A] tabular-nums mt-1">
              {metrics.monthlyTotal}
            </p>
            <p className="text-[10px] text-slate-400">Daily: {metrics.dailyTotal}</p>
          </div>
        </div>
      </div>

      {transferFeedback && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-5 py-3 text-xs font-medium text-emerald-900 flex items-center justify-between gap-3">
          <span>{transferFeedback}</span>
          <button
            type="button"
            onClick={() => setTransferFeedback(null)}
            className="underline font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {activeSection === 'desk-home' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => setPeriodWindow('daily')}
              className={`text-left rounded-xl border p-5 transition-colors cursor-pointer ${
                periodWindow === 'daily'
                  ? 'bg-[#0B192C] text-white border-[#0B192C]'
                  : 'bg-white border-slate-200 hover:border-[#C59B27]'
              }`}
            >
              <p
                className={`text-xs font-semibold ${
                  periodWindow === 'daily' ? 'text-[#D9B44A]' : 'text-slate-500'
                }`}
              >
                Daily Queries (Today)
              </p>
              <p className="font-display text-3xl font-bold tabular-nums mt-1">
                {metrics.dailyTotal}
              </p>
              <p
                className={`text-[11px] mt-1 ${
                  periodWindow === 'daily' ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                Click to filter today&apos;s tickets
              </p>
            </button>

            <button
              type="button"
              onClick={() => setPeriodWindow('weekly')}
              className={`text-left rounded-xl border p-5 transition-colors cursor-pointer ${
                periodWindow === 'weekly'
                  ? 'bg-[#0B192C] text-white border-[#0B192C]'
                  : 'bg-white border-slate-200 hover:border-[#C59B27]'
              }`}
            >
              <p
                className={`text-xs font-semibold ${
                  periodWindow === 'weekly' ? 'text-[#D9B44A]' : 'text-slate-500'
                }`}
              >
                Weekly Queries (Last 7 Days)
              </p>
              <p className="font-display text-3xl font-bold tabular-nums mt-1">
                {metrics.weeklyTotal}
              </p>
              <p
                className={`text-[11px] mt-1 ${
                  periodWindow === 'weekly' ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                Click to filter this week
              </p>
            </button>

            <button
              type="button"
              onClick={() => setPeriodWindow('monthly')}
              className={`text-left rounded-xl border p-5 transition-colors cursor-pointer ${
                periodWindow === 'monthly'
                  ? 'bg-[#0B192C] text-white border-[#0B192C]'
                  : 'bg-white border-slate-200 hover:border-[#C59B27]'
              }`}
            >
              <p
                className={`text-xs font-semibold ${
                  periodWindow === 'monthly' ? 'text-[#D9B44A]' : 'text-slate-500'
                }`}
              >
                Monthly Queries (This Month)
              </p>
              <p className="font-display text-3xl font-bold tabular-nums mt-1">
                {metrics.monthlyTotal}
              </p>
              <p
                className={`text-[11px] mt-1 ${
                  periodWindow === 'monthly' ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                Click to filter this month
              </p>
            </button>

            <button
              type="button"
              onClick={() => setPeriodWindow('all')}
              className={`text-left rounded-xl border p-5 transition-colors cursor-pointer ${
                periodWindow === 'all'
                  ? 'bg-[#0B192C] text-white border-[#0B192C]'
                  : 'bg-white border-slate-200 hover:border-[#C59B27]'
              }`}
            >
              <p
                className={`text-xs font-semibold ${
                  periodWindow === 'all' ? 'text-[#D9B44A]' : 'text-slate-500'
                }`}
              >
                All Assigned Tickets
              </p>
              <p className="font-display text-3xl font-bold tabular-nums mt-1">
                {metrics.totalAssignedTickets}
              </p>
              <p
                className={`text-[11px] mt-1 ${
                  periodWindow === 'all' ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {metrics.openAssignedTickets} open · {closedDeals.length} closed
              </p>
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <LayoutDashboard className="w-5 h-5 text-[#9F7512]" />
                <div>
                  <h3 className="font-display text-lg font-bold text-[#0B192C]">
                    Query Feed ({periodWindow === 'all' ? 'All Assigned' : `${periodWindow} window`})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Showing {filteredHomeLeads.length} leads &amp; {filteredHomeThreads.length} live
                    queries. Switch to Assigned Tickets or Closed Deals for comments and transfers.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSwitchSection('desk-leads')}
                  className="px-3.5 py-2 rounded-lg bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#132642] cursor-pointer"
                >
                  Manage &amp; Transfer Tickets
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchSection('desk-closed')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C59B27] text-[#07111E] text-xs font-bold hover:bg-[#D9B44A] cursor-pointer"
                >
                  <Archive className="w-3.5 h-3.5" />
                  Closed Deals ({currentFY})
                </button>
              </div>
            </div>

            {filteredHomeLeads.length === 0 && filteredHomeThreads.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                No assigned queries in the selected {periodWindow} window yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-200">
                {filteredHomeLeads.map((l) => (
                  <div
                    key={l.id}
                    className="py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#9F7512]">
                        Desk Lead · {l.status} ·{' '}
                        <span className="text-slate-500 font-mono tabular-nums font-normal">
                          {formatReadableTs(l.createdAt)}
                        </span>
                      </p>
                      <p className="font-display text-base font-bold text-[#0B192C] mt-0.5">
                        {l.fullName} — {l.subject}
                      </p>
                      <p className="text-slate-600 tabular-nums">
                        {l.phone} · {l.email}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSwitchSection('desk-leads')}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-[#0B192C] hover:border-[#C59B27] cursor-pointer"
                    >
                      Open / Transfer
                    </button>
                  </div>
                ))}

                {filteredHomeThreads.map((t) => (
                  <div
                    key={t.id}
                    className="py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#9F7512]">
                        Live Chat · {t.status} ·{' '}
                        <span className="text-slate-500 font-mono tabular-nums font-normal">
                          {formatReadableTs(t.createdAt)}
                        </span>
                      </p>
                      <p className="font-display text-base font-bold text-[#0B192C] mt-0.5">
                        {t.ownerName} — {t.subject}
                      </p>
                      <p className="text-slate-600 truncate max-w-xl">{t.lastMessagePreview}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectThread(t.id);
                        onSwitchSection('desk-queries');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#132642] cursor-pointer"
                    >
                      Reply / Transfer
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeSection === 'desk-leads' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="pb-3 border-b border-slate-200">
            <h3 className="font-display text-xl font-bold text-[#0B192C]">
              Assigned Tickets &amp; Leads ({assignedLeads.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Inspect client contact details (Name, Phone, Email), log follow-up notes, close deals
              with a closing comment, or transfer tickets to another active Live CA Agent.
            </p>
          </div>

          {assignedLeads.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <UserCheck className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-[#0B192C]">No leads assigned to you yet</p>
              <p className="text-xs text-slate-500">
                When an Admin or colleague assigns a Live CA Desk ticket to {agent.email}, it
                appears here immediately.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {assignedLeads.map((lead) => {
                const draftNotes = noteDrafts[lead.id] ?? lead.deskNotes;
                const draftClosing = closingDrafts[lead.id] ?? lead.closingComment ?? '';
                const cleanWa = lead.phone.replace(/[^0-9]/g, '');
                const waUrl = cleanWa
                  ? `https://wa.me/${cleanWa.length === 10 ? `91${cleanWa}` : cleanWa}?text=${encodeURIComponent(`Hello ${lead.fullName}, this is ${agent.fullName} from ${FIRM_NAME} regarding your Live CA Desk query "${lead.subject}".`)}`
                  : buildWhatsAppUrl(`Lead ${lead.id} — ${lead.fullName}`);

                return (
                  <div key={lead.id} className="py-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-[#9F7512]">
                          {lead.urgency} · <span className="capitalize">{lead.status}</span> ·{' '}
                          <span className="text-slate-500 font-mono tabular-nums font-normal">
                            {formatReadableTs(lead.createdAt)}
                          </span>
                        </p>
                        <h4 className="font-display text-lg font-bold text-[#0B192C] mt-0.5">
                          {lead.fullName} — {lead.subject}
                        </h4>
                        <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                          Phone: <strong className="text-[#0B192C]">{lead.phone}</strong> · Email:{' '}
                          <strong className="text-[#0B192C]">{lead.email}</strong>
                        </p>
                        {lead.transferredBy && (
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Transferred by {lead.transferredBy}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#132642]"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-[#D9B44A]" />
                          WhatsApp
                        </a>
                        <a
                          href={`mailto:${lead.email}?subject=${encodeURIComponent(`Re: ${lead.subject} — ${FIRM_NAME}`)}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-[#0B192C] hover:border-[#C59B27]"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          Email
                        </a>
                        {lead.threadId && (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectThread(lead.threadId);
                              onSwitchSection('desk-queries');
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-[#9F7512] hover:border-[#C59B27] cursor-pointer"
                          >
                            Open Live Chat
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs text-slate-700 leading-relaxed">
                      <strong className="text-[#0B192C]">Client Query:</strong> {lead.message}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        maxLength={1000}
                        value={draftNotes}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [lead.id]: e.target.value }))
                        }
                        placeholder="Internal follow-up / call progress notes..."
                        className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-slate-300 text-xs"
                      />
                      <select
                        aria-label={`Set status for lead ${lead.fullName}`}
                        value={lead.status}
                        onChange={(e) =>
                          void onUpdateLead(
                            lead.id,
                            e.target.value as DeskLeadStatus,
                            draftNotes,
                            draftClosing,
                          )
                        }
                        className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white font-semibold"
                      >
                        <option value="assigned">Assigned</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateLead(lead.id, lead.status, draftNotes, draftClosing)
                        }
                        className="px-4 py-2 rounded-lg bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#132642] cursor-pointer"
                      >
                        Save Note
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg p-3">
                      <input
                        type="text"
                        maxLength={1000}
                        value={draftClosing}
                        onChange={(e) =>
                          setClosingDrafts((prev) => ({ ...prev, [lead.id]: e.target.value }))
                        }
                        placeholder="Closing deal comment (saved to Closed Deals & FY Bin)..."
                        className="flex-1 min-w-[200px] px-3 py-1.5 rounded border border-slate-300 bg-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateLead(lead.id, 'resolved', draftNotes, draftClosing)
                        }
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Close Deal with Comment
                      </button>
                    </div>

                    {otherActiveAgents.length > 0 && lead.status !== 'resolved' && (
                      <div className="flex flex-wrap items-center gap-2 bg-amber-50/60 border border-amber-200 rounded-lg p-3">
                        <span className="text-[11px] font-semibold text-[#0B192C]">
                          Transfer Ticket:
                        </span>
                        <select
                          aria-label={`Transfer ticket ${lead.subject} to another agent`}
                          value={transferTargets[`lead_${lead.id}`] || ''}
                          onChange={(e) =>
                            setTransferTargets((prev) => ({
                              ...prev,
                              [`lead_${lead.id}`]: e.target.value,
                            }))
                          }
                          className="px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs"
                        >
                          <option value="">Select colleague CA Agent...</option>
                          {otherActiveAgents.map((a) => (
                            <option key={a.email} value={a.email}>
                              {a.fullName} ({a.officeLocation})
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          maxLength={300}
                          value={transferNotes[`lead_${lead.id}`] || ''}
                          onChange={(e) =>
                            setTransferNotes((prev) => ({
                              ...prev,
                              [`lead_${lead.id}`]: e.target.value,
                            }))
                          }
                          placeholder="Optional handover note..."
                          className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => void handleLeadTransferSubmit(lead)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#C59B27] text-[#07111E] text-xs font-bold hover:bg-[#D9B44A] cursor-pointer"
                        >
                          <ArrowRightLeft className="w-3.5 h-3.5" />
                          Transfer Ticket
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeSection === 'desk-queries' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="font-display text-lg font-bold text-[#0B192C] pb-3 border-b border-slate-200">
              Assigned Live CA Queries ({assignedThreads.length})
            </h3>

            {assignedThreads.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                No live chat threads assigned to your desk yet.
              </p>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto">
                {assignedThreads.map((thread) => (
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
                      {thread.lastMessagePreview}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col min-h-[480px]">
            {!activeThread ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
                <Headset className="w-9 h-9 text-slate-300 mb-3" />
                <p className="font-display text-lg font-bold text-[#0B192C]">
                  Select an Assigned Query Thread
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-sm">
                  Choose any client query from the left list to respond in real time, close with a
                  comment, or transfer to another Live CA Agent.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 mb-3 border-b border-slate-200">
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
                      aria-label="Update thread status"
                      value={activeThread.status}
                      onChange={(e) =>
                        void onUpdateThreadStatus(
                          activeThread.id,
                          e.target.value as ThreadStatus,
                          threadClosingDrafts[activeThread.id] ??
                            activeThread.closingComment ??
                            '',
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

                {otherActiveAgents.length > 0 && activeThread.status !== 'resolved' && (
                  <div className="mb-3 flex flex-wrap items-center gap-2 bg-amber-50/60 border border-amber-200 rounded-lg p-2.5">
                    <span className="text-[11px] font-semibold text-[#0B192C]">
                      Transfer Query:
                    </span>
                    <select
                      aria-label="Select Live CA Agent to transfer thread"
                      value={transferTargets[`thread_${activeThread.id}`] || ''}
                      onChange={(e) =>
                        setTransferTargets((prev) => ({
                          ...prev,
                          [`thread_${activeThread.id}`]: e.target.value,
                        }))
                      }
                      className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs"
                    >
                      <option value="">Select colleague CA Agent...</option>
                      {otherActiveAgents.map((a) => (
                        <option key={a.email} value={a.email}>
                          {a.fullName} ({a.email})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => void handleThreadTransferSubmit(activeThread)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#C59B27] text-[#07111E] text-xs font-bold hover:bg-[#D9B44A] cursor-pointer"
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                      Transfer
                    </button>
                  </div>
                )}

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
                    placeholder="Closing deal comment when marking resolved..."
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
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Close Deal
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto space-y-3 mb-4 max-h-[280px] pr-1">
                  {threadMessages.map((msg) => {
                    const isPartnerMsg = msg.senderRole === 'partner';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isPartnerMsg ? 'items-end' : 'items-start'}`}
                      >
                        <span className="text-[11px] text-slate-500 mb-1">
                          {msg.senderName} · {isPartnerMsg ? 'CA Desk' : 'Client'}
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
                  onSubmit={handleSendReply}
                  className="pt-3 border-t border-slate-200 flex items-center gap-2"
                >
                  <input
                    type="text"
                    maxLength={1500}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Reply to client as CA Desk Agent..."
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
      )}

      {activeSection === 'desk-closed' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#9F7512]">
                <Archive className="w-4 h-4" />
                Financial Year Closed Deals &amp; Queries (Starts April 1)
              </div>
              <h3 className="font-display text-xl font-bold text-[#0B192C] mt-1">
                {closedFyFilter === 'ALL' ? 'All Financial Years' : closedFyFilter} ·{' '}
                <span className="tabular-nums">{filteredClosedDeals.length}</span> Closed Queries
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {closedFyFilter === 'ALL'
                  ? 'Every closed lead, live query, and completed consultation assigned to you.'
                  : `Financial Year window: ${getFinancialYearRangeLabel(closedFyFilter)}`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter closed queries by Financial Year"
                value={closedFyFilter}
                onChange={(e) => setClosedFyFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white font-semibold"
              >
                {fyOptions.map((fy) => (
                  <option key={fy} value={fy}>
                    {fy} ({getFinancialYearRangeLabel(fy)})
                  </option>
                ))}
                <option value="ALL">All Financial Years</option>
              </select>

              <div className="relative w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={closedSearch}
                  onChange={(e) => setClosedSearch(e.target.value)}
                  placeholder="Search closed deals or comments..."
                  className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            {filteredClosedDeals.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <Archive className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-medium text-[#0B192C]">
                  No closed deals in {closedFyFilter === 'ALL' ? 'this filter' : closedFyFilter} yet
                </p>
                <p className="text-xs text-slate-500">
                  Mark an assigned ticket or live chat as Resolved with your closing comment to
                  record it under this Financial Year.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {filteredClosedDeals.map((deal) => (
                  <div key={deal.id} className="py-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-emerald-700">
                        {deal.recordType} · {deal.financialYear}
                      </span>
                      <span className="text-slate-500 font-mono tabular-nums">
                        Closed {formatReadableTs(deal.closedAt)}
                      </span>
                    </div>
                    <h4 className="font-display text-lg font-bold text-[#0B192C]">
                      {deal.clientName} — {deal.subject}
                    </h4>
                    <p className="text-xs text-slate-600 tabular-nums">
                      Phone: <strong className="text-[#0B192C]">{deal.clientPhone}</strong> · Email:{' '}
                      <strong className="text-[#0B192C]">{deal.clientEmail}</strong>
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs">
                      <div>
                        <p className="text-[11px] font-semibold text-slate-500">Client Query</p>
                        <p className="text-slate-700 mt-0.5">{deal.queryDetail}</p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-[#9F7512]">
                          Your Closing Comment
                        </p>
                        <p className="text-[#0B192C] mt-0.5">{deal.closingComment}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeSection === 'desk-bookings' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="pb-3 border-b border-slate-200">
            <h3 className="font-display text-xl font-bold text-[#0B192C]">
              Assigned Consultation Bookings ({assignedBookings.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Update consultation status or transfer sessions to another active Live CA Agent.
            </p>
          </div>

          {assignedBookings.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <CalendarCheck className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-[#0B192C]">
                No consultation bookings assigned yet
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {assignedBookings.map((bk) => (
                <div key={bk.id} className="py-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">
                        {bk.preferredDate} · {bk.preferredSlot} · {bk.city} · Ref {bk.id}
                      </p>
                      <h4 className="font-display text-lg font-bold text-[#0B192C] mt-0.5">
                        {bk.fullName} — {bk.serviceType}
                      </h4>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {bk.email} · <span className="tabular-nums">{bk.phone}</span>
                      </p>
                    </div>

                    <select
                      aria-label={`Update status for ${bk.fullName}`}
                      value={bk.status}
                      onChange={(e) =>
                        void onUpdateBookingStatus(bk.id, e.target.value as ConsultationStatus)
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white font-semibold"
                    >
                      <option value="pending">Pending</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>

                  {bk.notes && (
                    <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
                      <strong>Client Brief:</strong> {bk.notes}
                    </p>
                  )}

                  {otherActiveAgents.length > 0 &&
                    (bk.status === 'pending' || bk.status === 'confirmed') && (
                      <div className="flex flex-wrap items-center gap-2 bg-amber-50/60 border border-amber-200 rounded-lg p-2.5">
                        <span className="text-[11px] font-semibold text-[#0B192C]">
                          Transfer Booking:
                        </span>
                        <select
                          aria-label={`Transfer booking ${bk.id} to another agent`}
                          value={transferTargets[`bk_${bk.id}`] || ''}
                          onChange={(e) =>
                            setTransferTargets((prev) => ({
                              ...prev,
                              [`bk_${bk.id}`]: e.target.value,
                            }))
                          }
                          className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs"
                        >
                          <option value="">Select colleague CA Agent...</option>
                          {otherActiveAgents.map((a) => (
                            <option key={a.email} value={a.email}>
                              {a.fullName} ({a.email})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => void handleBookingTransferSubmit(bk)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#C59B27] text-[#07111E] text-xs font-bold hover:bg-[#D9B44A] cursor-pointer"
                        >
                          <ArrowRightLeft className="w-3.5 h-3.5" />
                          Transfer
                        </button>
                      </div>
                    )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
