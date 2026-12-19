import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Headset,
  LogIn,
  MessageCircle,
  Send,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  DeskAgent,
  SupportMessage,
  SupportThread,
  ThreadStatus,
  ThreadUrgency,
} from '@/src/types/firm';
import { FIRM_NAME, buildWhatsAppUrl } from '@/src/data/firmData';
import {
  OperationType,
  checkAdminAccess,
  db,
  fetchDeskAgentProfile,
  handleFirestoreError,
  isAdminUser,
  signInWithGoogle,
} from '@/src/lib/firebase';
import { dispatchAdminNotification } from '@/src/lib/notifications';

interface LiveChatWidgetProps {
  user: User | null;
  authReady: boolean;
  onOpenPortal?: () => void;
}

const URGENCY_OPTIONS: ThreadUrgency[] = [
  'Standard Query',
  'Urgent Scrutiny / Notice',
  'Deadline Today',
];

export function LiveChatWidget({ user, authReady, onOpenPortal }: LiveChatWidgetProps) {
  const [isDynamicAdmin, setIsDynamicAdmin] = useState(false);
  const isAdmin = isAdminUser(user) || isDynamicAdmin;
  const [deskAgent, setDeskAgent] = useState<DeskAgent | null>(null);

  useEffect(() => {
    let active = true;
    if (!authReady || !user || !user.emailVerified) {
      setIsDynamicAdmin(false);
      return;
    }
    if (isAdminUser(user)) {
      setIsDynamicAdmin(true);
      return;
    }
    void checkAdminAccess(user).then((allowed) => {
      if (active) setIsDynamicAdmin(allowed);
    });
    return () => {
      active = false;
    };
  }, [authReady, user]);

  const [isOpen, setIsOpen] = useState(false);
  const [threads, setThreads] = useState<SupportThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);

  // Mandatory Contact Intake fields (Name, Phone, Email collected BEFORE starting conversation)
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newUrgency, setNewUrgency] = useState<ThreadUrgency>('Urgent Scrutiny / Notice');
  const [newFirstMessage, setNewFirstMessage] = useState('');

  const [guestSubmittedLead, setGuestSubmittedLead] = useState<{
    leadId: string;
    fullName: string;
    phone: string;
    email: string;
    subject: string;
    urgency: ThreadUrgency;
  } | null>(null);

  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!authReady || !user || !user.emailVerified || isAdmin) {
      setDeskAgent(null);
      return;
    }
    void fetchDeskAgentProfile(user).then((agent) => {
      if (active) setDeskAgent(agent);
    });
    return () => {
      active = false;
    };
  }, [authReady, user, isAdmin]);

  useEffect(() => {
    if (user) {
      if (!contactName && user.displayName) setContactName(user.displayName.slice(0, 100));
      if (!contactEmail && user.email) setContactEmail(user.email.slice(0, 120));
    }
  }, [user, contactName, contactEmail]);

  const handleChatSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    const result = await signInWithGoogle();
    if (result.error) {
      setAuthError(result.error);
    }
    setSigningIn(false);
  };

  const uid = user?.emailVerified ? user.uid : undefined;
  const userEmailLower = user?.emailVerified ? (user.email || '').trim().toLowerCase() : '';

  useEffect(() => {
    if (!authReady || !uid) {
      setThreads([]);
      setActiveThreadId(null);
      return;
    }

    const path = 'supportThreads';
    if (isAdmin) {
      const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(25));
      return onSnapshot(
        q,
        (snapshot) => {
          const items = snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SupportThread, 'id'>),
          }));
          setThreads(items);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, path),
      );
    }

    if (deskAgent && userEmailLower) {
      let ownedItems: SupportThread[] = [];
      let assignedItems: SupportThread[] = [];
      const syncMerged = () => {
        const merged = new Map<string, SupportThread>();
        for (const t of ownedItems) merged.set(t.id, t);
        for (const t of assignedItems) merged.set(t.id, t);
        const list = Array.from(merged.values()).sort(
          (a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0),
        );
        setThreads(list);
      };

      const unsubOwn = onSnapshot(
        query(collection(db, path), where('ownerId', '==', uid), limit(25)),
        (snap) => {
          ownedItems = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SupportThread, 'id'>),
          }));
          syncMerged();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, path),
      );
      const unsubAssigned = onSnapshot(
        query(collection(db, path), where('assignedAgentEmail', '==', userEmailLower), limit(25)),
        (snap) => {
          assignedItems = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SupportThread, 'id'>),
          }));
          syncMerged();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, path),
      );
      return () => {
        unsubOwn();
        unsubAssigned();
      };
    }

    const q = query(collection(db, path), where('ownerId', '==', uid), limit(25));
    return onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SupportThread, 'id'>),
        }));
        items.sort(
          (a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0),
        );
        setThreads(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, path),
    );
  }, [authReady, uid, isAdmin, deskAgent, userEmailLower]);

  useEffect(() => {
    if (!authReady || !uid || !activeThreadId) {
      setMessages([]);
      return;
    }

    const path = `supportThreads/${activeThreadId}/messages`;
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(50));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SupportMessage, 'id'>),
        }));
        setMessages(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );

    return unsubscribe;
  }, [authReady, uid, activeThreadId]);

  const activeThread = threads.find((t) => t.id === activeThreadId) || null;
  const canActAsPartner = Boolean(
    isAdmin ||
      (deskAgent &&
        activeThread?.assignedAgentEmail &&
        activeThread.assignedAgentEmail.toLowerCase() === userEmailLower),
  );

  const validateIntakeFields = () => {
    const cleanName = contactName.trim();
    const cleanPhone = contactPhone.trim();
    const cleanEmail = contactEmail.trim();
    const cleanSubject = newSubject.trim();
    const cleanMsg = newFirstMessage.trim();

    if (cleanName.length < 2 || cleanName.length > 100) {
      return 'Please enter your full name (2–100 characters) before starting.';
    }
    if (cleanPhone.length < 7 || cleanPhone.length > 20) {
      return 'Please enter a valid phone / WhatsApp number before starting.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 120) {
      return 'Please enter a valid email address before starting.';
    }
    if (cleanSubject.length < 2 || cleanSubject.length > 140) {
      return 'Please enter a brief subject (2–140 characters).';
    }
    if (cleanMsg.length < 1 || cleanMsg.length > 1500) {
      return 'Please summarize your query (1–1500 characters).';
    }
    return null;
  };

  const handleGuestLeadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setChatError(null);

    const validationErr = validateIntakeFields();
    if (validationErr) {
      setChatError(validationErr);
      return;
    }

    const cleanName = contactName.trim().slice(0, 100);
    const cleanPhone = contactPhone.trim().slice(0, 20);
    const cleanEmail = contactEmail.trim().slice(0, 120);
    const cleanSubject = newSubject.trim().slice(0, 140);
    const cleanMsg = newFirstMessage.trim().slice(0, 1500);

    setSending(true);
    const leadId = `lead_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    try {
      await setDoc(doc(db, 'deskLeads', leadId), {
        ownerId: 'guest',
        fullName: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        subject: cleanSubject,
        urgency: newUrgency,
        message: cleanMsg,
        source: 'floating_desk',
        status: 'new',
        assignedAgentEmail: '',
        assignedAgentName: '',
        deskNotes: '',
        threadId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      void dispatchAdminNotification({
        eventType: 'live_desk_lead',
        actorName: cleanName,
        actorEmail: cleanEmail,
        actorPhone: cleanPhone,
        summary: `Live CA Desk Lead (${newUrgency}): ${cleanSubject}`,
        details: {
          'Lead ID': leadId,
          Source: 'Floating Live CA Desk (Visitor Intake)',
          Urgency: newUrgency,
          Subject: cleanSubject,
          Message: cleanMsg,
        },
      });

      setGuestSubmittedLead({
        leadId,
        fullName: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        subject: cleanSubject,
        urgency: newUrgency,
      });
      setNewSubject('');
      setNewFirstMessage('');
    } catch (err) {
      setChatError(
        err instanceof Error
          ? err.message
          : 'Unable to register Live CA Desk request right now.',
      );
    } finally {
      setSending(false);
    }
  };

  const handleStartThread = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) return;
    setChatError(null);

    const validationErr = validateIntakeFields();
    if (validationErr) {
      setChatError(validationErr);
      return;
    }

    const cleanName = contactName.trim().slice(0, 100);
    const cleanPhone = contactPhone.trim().slice(0, 20);
    const cleanEmail = contactEmail.trim().slice(0, 120);
    const cleanSubject = newSubject.trim().slice(0, 140);
    const cleanMsg = newFirstMessage.trim().slice(0, 1500);

    setSending(true);
    const threadId = `th_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const leadId = `lead_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const threadPath = `supportThreads/${threadId}`;

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'supportThreads', threadId), {
        ownerId: user.uid,
        ownerName: cleanName,
        ownerEmail: cleanEmail,
        ownerPhone: cleanPhone,
        subject: cleanSubject,
        urgency: newUrgency,
        status: 'open',
        lastMessagePreview: cleanMsg.slice(0, 200),
        assignedAgentEmail: '',
        assignedAgentName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'supportThreads', threadId, 'messages', messageId), {
        threadId,
        senderId: user.uid,
        senderName: cleanName,
        senderRole: isAdmin ? 'partner' : 'client',
        body: cleanMsg,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'deskLeads', leadId), {
        ownerId: user.uid,
        fullName: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        subject: cleanSubject,
        urgency: newUrgency,
        message: cleanMsg,
        source: 'floating_desk',
        status: 'new',
        assignedAgentEmail: '',
        assignedAgentName: '',
        deskNotes: '',
        threadId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      void dispatchAdminNotification({
        eventType: 'live_desk_lead',
        actorName: cleanName,
        actorEmail: cleanEmail,
        actorPhone: cleanPhone,
        summary: `Live CA Desk Conversation Started (${newUrgency}): ${cleanSubject}`,
        details: {
          'Lead ID': leadId,
          'Thread ID': threadId,
          Source: 'Floating Live CA Desk (Signed-In)',
          Urgency: newUrgency,
          Subject: cleanSubject,
          Message: cleanMsg,
        },
      });

      setNewSubject('');
      setNewFirstMessage('');
      setActiveThreadId(threadId);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, threadPath);
    } finally {
      setSending(false);
    }
  };

  const handleSendReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !activeThread) return;
    const text = replyText.trim();
    if (!text || text.length > 1500) return;

    setSending(true);
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const path = `supportThreads/${activeThread.id}/messages/${messageId}`;
    const roleForMsg: 'client' | 'partner' = canActAsPartner ? 'partner' : 'client';

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'supportThreads', activeThread.id, 'messages', messageId), {
        threadId: activeThread.id,
        senderId: user.uid,
        senderName: (user.displayName || user.email || 'User').slice(0, 100),
        senderRole: roleForMsg,
        body: text,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'supportThreads', activeThread.id), {
        lastMessagePreview: text.slice(0, 200),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setReplyText('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    } finally {
      setSending(false);
    }
  };

  const handlePartnerThreadStatus = async (threadId: string, status: ThreadStatus) => {
    if (!canActAsPartner) return;
    const path = `supportThreads/${threadId}`;
    try {
      await updateDoc(doc(db, 'supportThreads', threadId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const whatsappUrl = buildWhatsAppUrl(
    activeThread
      ? `Urgent Tax Desk Escalation (${activeThread.urgency}) — Name: ${activeThread.ownerName}, Phone: ${activeThread.ownerPhone || 'N/A'}, Email: ${activeThread.ownerEmail}, Subject: ${activeThread.subject} [Thread ${activeThread.id}]`
      : guestSubmittedLead
        ? `Live CA Desk Inquiry (${guestSubmittedLead.urgency}) — Name: ${guestSubmittedLead.fullName}, Phone: ${guestSubmittedLead.phone}, Email: ${guestSubmittedLead.email}, Subject: ${guestSubmittedLead.subject} [Ref ${guestSubmittedLead.leadId}]`
        : `Hello ${FIRM_NAME}, I need urgent assistance with an audit, tax, or accounting query.`,
  );

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-3">
      {isOpen && (
        <div
          role="dialog"
          aria-label="Live CA Support Desk"
          className="w-[calc(100vw-2rem)] sm:w-[400px] h-[560px] max-h-[82vh] bg-white border border-slate-200 rounded-xl shadow-xl flex flex-col overflow-hidden"
        >
          <div className="bg-[#0B192C] text-white px-5 py-4 flex items-center justify-between gap-3 border-b border-[#1D3557]">
            <div className="flex items-center gap-2.5 min-w-0">
              {(activeThread || guestSubmittedLead) && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveThreadId(null);
                    setGuestSubmittedLead(null);
                  }}
                  aria-label="Back to Live CA Desk intake"
                  className="p-1 rounded hover:bg-[#132642] text-slate-200 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <div className="min-w-0">
                <h3 className="font-display text-base font-bold text-white truncate">
                  {activeThread ? activeThread.subject : 'Live CA Support Desk'}
                </h3>
                <p className="text-[11px] text-[#D9B44A] truncate">
                  {activeThread
                    ? `${activeThread.urgency} · ${activeThread.status}${activeThread.assignedAgentName ? ` · Agent: ${activeThread.assignedAgentName}` : ''}`
                    : 'Collects Contact Details First · Direct CA & Agent Desk'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close live chat"
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-[#132642] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 bg-slate-50">
            {!user || !user.emailVerified ? (
              guestSubmittedLead ? (
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-display text-lg font-bold text-[#0B192C]">
                        Lead &amp; Query Logged
                      </h4>
                      <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                        Ref: {guestSubmittedLead.leadId}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Thank you, <strong>{guestSubmittedLead.fullName}</strong>. Our Admin &amp; CA
                    Desk has been alerted with your contact details ({guestSubmittedLead.phone} ·{' '}
                    {guestSubmittedLead.email}).
                  </p>
                  <div className="space-y-2 pt-1">
                    {!user && (
                      <button
                        type="button"
                        disabled={signingIn}
                        onClick={() => void handleChatSignIn()}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#132642] disabled:opacity-60 cursor-pointer"
                      >
                        <LogIn className="w-4 h-4 text-[#D9B44A]" />
                        {signingIn ? 'Opening Google Sign-In...' : 'Sign In with Google for Live Chat'}
                      </button>
                    )}
                    {onOpenPortal && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsOpen(false);
                          onOpenPortal();
                        }}
                        className="w-full px-4 py-2 rounded-lg border border-slate-300 bg-white text-[#0B192C] text-xs font-semibold hover:border-[#C59B27] cursor-pointer"
                      >
                        Open Portal (Email / Password Login)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setGuestSubmittedLead(null)}
                      className="w-full text-xs text-slate-500 hover:text-[#0B192C] py-1 cursor-pointer"
                    >
                      Submit Another Desk Query
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <form
                    onSubmit={handleGuestLeadSubmit}
                    noValidate
                    className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#0B192C]">
                        Step 1: Enter Your Contact Details
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Name, Phone &amp; Email are required before starting your Live CA Desk
                        session.
                      </p>
                    </div>

                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Full Name *"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0B192C]"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="tel"
                        required
                        maxLength={20}
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        placeholder="Phone / WhatsApp *"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs tabular-nums focus:outline-none focus:border-[#0B192C]"
                      />
                      <input
                        type="email"
                        required
                        maxLength={120}
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder="Email Address *"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0B192C]"
                      />
                    </div>
                    <input
                      type="text"
                      required
                      maxLength={140}
                      value={newSubject}
                      onChange={(e) => setNewSubject(e.target.value)}
                      placeholder="Subject (e.g. UAE Tax / Stock Analysis / GST Notice) *"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0B192C]"
                    />
                    <select
                      aria-label="Query urgency"
                      value={newUrgency}
                      onChange={(e) => setNewUrgency(e.target.value as ThreadUrgency)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#0B192C]"
                    >
                      {URGENCY_OPTIONS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                    <textarea
                      rows={2}
                      required
                      maxLength={1500}
                      value={newFirstMessage}
                      onChange={(e) => setNewFirstMessage(e.target.value)}
                      placeholder="Summarize your tax, audit, or stock query *"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0B192C]"
                    />

                    {chatError && (
                      <p role="alert" className="text-[11px] font-medium text-red-700">
                        {chatError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={sending}
                      className="w-full px-4 py-2.5 rounded-lg bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#132642] disabled:opacity-60 cursor-pointer"
                    >
                      {sending ? 'Submitting Details...' : 'Submit Details & Connect to CA Desk'}
                    </button>
                  </form>

                  <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2 text-center">
                    <p className="text-[11px] text-slate-500">
                      Already registered? Sign in to track live chat threads inside your portal.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {!user && (
                        <button
                          type="button"
                          disabled={signingIn}
                          onClick={() => void handleChatSignIn()}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-[#0B192C] text-[11px] font-semibold hover:border-[#C59B27] cursor-pointer"
                        >
                          <LogIn className="w-3.5 h-3.5 text-[#9F7512]" />
                          Google Sign-In
                        </button>
                      )}
                      {onOpenPortal && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            onOpenPortal();
                          }}
                          className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white text-[#0B192C] text-[11px] font-semibold hover:border-[#C59B27] cursor-pointer"
                        >
                          Portal Login
                        </button>
                      )}
                    </div>
                    {authError && (
                      <p role="alert" className="text-[11px] font-medium text-red-700">
                        {authError}
                      </p>
                    )}
                  </div>
                </div>
              )
            ) : activeThread ? (
              <div className="space-y-3">
                {canActAsPartner && (
                  <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2">
                    <span className="text-[11px] font-semibold text-[#0B192C]">
                      Thread Status:
                    </span>
                    <select
                      value={activeThread.status}
                      onChange={(e) =>
                        void handlePartnerThreadStatus(
                          activeThread.id,
                          e.target.value as ThreadStatus,
                        )
                      }
                      className="text-xs border border-slate-300 rounded px-2 py-1 bg-white"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                )}

                {messages.map((msg) => {
                  const isMine = msg.senderId === user.uid;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[10px] text-slate-500 mb-1">
                        {msg.senderName} ({msg.senderRole === 'partner' ? 'CA Desk' : 'Client'})
                      </span>
                      <div
                        className={`max-w-[85%] rounded-lg px-3.5 py-2.5 text-xs leading-relaxed ${
                          isMine
                            ? 'bg-[#0B192C] text-white'
                            : 'bg-white border border-slate-200 text-slate-800'
                        }`}
                      >
                        {msg.body}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-4">
                {threads.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#0B192C]">
                      {deskAgent && !isAdmin ? 'Assigned & My Desk Threads' : 'Active Query Threads'}
                    </p>
                    <div className="space-y-2">
                      {threads.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setActiveThreadId(t.id)}
                          className="w-full text-left bg-white border border-slate-200 hover:border-[#C59B27] rounded-lg p-3 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-semibold text-[#9F7512]">{t.urgency}</span>
                            <span className="text-slate-500 capitalize">{t.status}</span>
                          </div>
                          <p className="text-xs font-bold text-[#0B192C] mt-0.5 truncate">
                            {t.subject}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                            {t.ownerName} {t.ownerPhone ? `· ${t.ownerPhone}` : ''} —{' '}
                            {t.lastMessagePreview}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <form
                  onSubmit={handleStartThread}
                  noValidate
                  className="bg-white border border-slate-200 rounded-lg p-4 space-y-2.5"
                >
                  <div>
                    <p className="text-xs font-bold text-[#0B192C]">
                      Confirm Contact &amp; Start Live Query
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Name, Phone &amp; Email are captured first for our CA Desk log.
                    </p>
                  </div>

                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Full Name *"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0B192C]"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="tel"
                      required
                      maxLength={20}
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="Phone / WhatsApp *"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs tabular-nums focus:outline-none focus:border-[#0B192C]"
                    />
                    <input
                      type="email"
                      required
                      maxLength={120}
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="Email Address *"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0B192C]"
                    />
                  </div>

                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={newSubject}
                    onChange={(e) => setNewSubject(e.target.value)}
                    placeholder="e.g. Sec 148A notice response due Friday *"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0B192C]"
                  />

                  <select
                    aria-label="Query urgency"
                    value={newUrgency}
                    onChange={(e) => setNewUrgency(e.target.value as ThreadUrgency)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#0B192C]"
                  >
                    {URGENCY_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>

                  <textarea
                    rows={2}
                    required
                    maxLength={1500}
                    value={newFirstMessage}
                    onChange={(e) => setNewFirstMessage(e.target.value)}
                    placeholder="Summarize your tax or compliance question *"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0B192C]"
                  />

                  {chatError && (
                    <p role="alert" className="text-[11px] font-medium text-red-700">
                      {chatError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={sending}
                    className="w-full px-4 py-2 rounded-lg bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#132642] disabled:opacity-60 cursor-pointer"
                  >
                    {sending ? 'Connecting...' : 'Start Live Query'}
                  </button>
                </form>
              </div>
            )}
          </div>

          <div className="bg-white border-t border-slate-200 p-3 space-y-2">
            {activeThread && user && activeThread.status !== 'resolved' && (
              <form onSubmit={handleSendReply} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={1500}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a message to CA desk..."
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0B192C]"
                />
                <button
                  type="submit"
                  disabled={sending || !replyText.trim()}
                  aria-label="Send message"
                  className="p-2 rounded-lg bg-[#0B192C] text-white hover:bg-[#132642] disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            )}

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-semibold text-[#9F7512] hover:text-[#0B192C]"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Escalate Directly on WhatsApp
            </a>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2">
        <a
          href={buildWhatsAppUrl(`Hello ${FIRM_NAME}, I have an online CA inquiry.`)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp"
          className="h-11 w-11 rounded-lg bg-white border border-slate-300 text-[#0B192C] shadow-md hover:border-[#C59B27] flex items-center justify-center transition-colors"
        >
          <MessageCircle className="w-5 h-5 text-[#9F7512]" />
        </a>

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="h-11 px-4 rounded-lg bg-[#0B192C] text-white border border-[#1D3557] shadow-md hover:bg-[#132642] inline-flex items-center gap-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
        >
          <Headset className="w-4 h-4 text-[#D9B44A]" />
          Live CA Desk
        </button>
      </div>
    </div>
  );
}
