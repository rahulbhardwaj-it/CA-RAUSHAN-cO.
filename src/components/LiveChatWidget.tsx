import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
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
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  SupportMessage,
  SupportThread,
  ThreadStatus,
  ThreadUrgency,
} from '@/src/types/firm';
import { FIRM_NAME, buildWhatsAppUrl } from '@/src/data/firmData';
import {
  ADMIN_EMAIL,
  OperationType,
  db,
  handleFirestoreError,
  signInWithGoogle,
} from '@/src/lib/firebase';

interface LiveChatWidgetProps {
  user: User | null;
  authReady: boolean;
}

const URGENCY_OPTIONS: ThreadUrgency[] = [
  'Standard Query',
  'Urgent Scrutiny / Notice',
  'Deadline Today',
];

export function LiveChatWidget({ user, authReady }: LiveChatWidgetProps) {
  const isAdmin = Boolean(user?.email && user.email === ADMIN_EMAIL && user.emailVerified);

  const [isOpen, setIsOpen] = useState(false);
  const [threads, setThreads] = useState<SupportThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);

  const [newSubject, setNewSubject] = useState('');
  const [newUrgency, setNewUrgency] = useState<ThreadUrgency>('Urgent Scrutiny / Notice');
  const [newFirstMessage, setNewFirstMessage] = useState('');
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const handleChatSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    const result = await signInWithGoogle();
    if (result.error) {
      setAuthError(result.error);
    }
    setSigningIn(false);
  };

  const uid = user?.uid;

  useEffect(() => {
    if (!authReady || !uid) {
      setThreads([]);
      setActiveThreadId(null);
      return;
    }

    const path = 'supportThreads';
    const q = isAdmin
      ? query(collection(db, path), orderBy('updatedAt', 'desc'), limit(25))
      : query(collection(db, path), where('ownerId', '==', uid), limit(25));

    const unsubscribe = onSnapshot(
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
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );

    return unsubscribe;
  }, [authReady, uid, isAdmin]);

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

  const handleStartThread = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setChatError(null);

    const subject = newSubject.trim();
    const firstMsg = newFirstMessage.trim();
    if (subject.length < 2 || subject.length > 140) {
      setChatError('Please enter a brief subject (2–140 characters).');
      return;
    }
    if (firstMsg.length < 1 || firstMsg.length > 1500) {
      setChatError('Please describe your query (1–1500 characters).');
      return;
    }

    setSending(true);
    const threadId = `th_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const threadPath = `supportThreads/${threadId}`;

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'supportThreads', threadId), {
        ownerId: user.uid,
        ownerName: (user.displayName || user.email || 'Client').slice(0, 100),
        ownerEmail: (user.email || '').slice(0, 120),
        subject,
        urgency: newUrgency,
        status: 'open',
        lastMessagePreview: firstMsg.slice(0, 200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'supportThreads', threadId, 'messages', messageId), {
        threadId,
        senderId: user.uid,
        senderName: (user.displayName || user.email || 'Client').slice(0, 100),
        senderRole: isAdmin ? 'partner' : 'client',
        body: firstMsg,
        createdAt: serverTimestamp(),
      });
      await batch.commit();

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

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'supportThreads', activeThread.id, 'messages', messageId), {
        threadId: activeThread.id,
        senderId: user.uid,
        senderName: (user.displayName || user.email || 'User').slice(0, 100),
        senderRole: isAdmin ? 'partner' : 'client',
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

  const handleAdminThreadStatus = async (threadId: string, status: ThreadStatus) => {
    if (!isAdmin) return;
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
      ? `Urgent Tax Desk Escalation (${activeThread.urgency}) — Subject: ${activeThread.subject} [Thread ${activeThread.id}]`
      : `Hello ${FIRM_NAME}, I need urgent assistance with an audit, tax, or accounting query.`,
  );

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-3">
      {isOpen && (
        <div
          role="dialog"
          aria-label="Live CA Support Desk"
          className="w-[calc(100vw-2rem)] sm:w-[390px] h-[520px] max-h-[78vh] bg-white border border-slate-200 rounded-xl shadow-xl flex flex-col overflow-hidden"
        >
          <div className="bg-[#0B192C] text-white px-5 py-4 flex items-center justify-between gap-3 border-b border-[#1D3557]">
            <div className="flex items-center gap-2.5 min-w-0">
              {activeThread && (
                <button
                  type="button"
                  onClick={() => setActiveThreadId(null)}
                  aria-label="Back to support threads"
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
                    ? `${activeThread.urgency} · ${activeThread.status}`
                    : 'Urgent Tax Queries & WhatsApp Handoff'}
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
            {!user ? (
              <div className="h-full flex flex-col justify-center items-center text-center px-4 space-y-4">
                <Headset className="w-9 h-9 text-[#0B192C]" />
                <div>
                  <h4 className="font-display text-lg font-bold text-[#0B192C]">
                    Urgent Compliance &amp; Notice Support
                  </h4>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    Sign in with Google to open a live ticket with our duty CA partner, or message
                    our advisory desk directly on WhatsApp.
                  </p>
                </div>

                <div className="w-full space-y-2.5">
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={() => void handleChatSignIn()}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#132642] disabled:opacity-60 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4 text-[#D9B44A]" />
                    {signingIn ? 'Opening Google Sign-In...' : 'Sign In for Live CA Chat'}
                  </button>

                  {authError && (
                    <p role="alert" className="text-[11px] font-medium text-red-700 leading-snug">
                      {authError}
                    </p>
                  )}

                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-[#0B192C] text-xs font-semibold hover:border-[#C59B27]"
                  >
                    <MessageCircle className="w-4 h-4 text-[#9F7512]" />
                    Continue on WhatsApp Now
                  </a>
                </div>
              </div>
            ) : activeThread ? (
              <div className="space-y-3">
                {isAdmin && (
                  <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2">
                    <span className="text-[11px] font-semibold text-[#0B192C]">
                      Thread Status:
                    </span>
                    <select
                      value={activeThread.status}
                      onChange={(e) =>
                        void handleAdminThreadStatus(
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
                        {msg.senderName} ({msg.senderRole === 'partner' ? 'CA Partner' : 'Client'})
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
              <div className="space-y-5">
                {threads.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#0B192C]">Active Query Threads</p>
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
                            {t.lastMessagePreview}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <form
                  onSubmit={handleStartThread}
                  className="bg-white border border-slate-200 rounded-lg p-4 space-y-3"
                >
                  <p className="text-xs font-bold text-[#0B192C]">Open Urgent Query Ticket</p>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={newSubject}
                    onChange={(e) => setNewSubject(e.target.value)}
                    placeholder="e.g. Sec 148A notice response due Friday"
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
                    rows={3}
                    required
                    maxLength={1500}
                    value={newFirstMessage}
                    onChange={(e) => setNewFirstMessage(e.target.value)}
                    placeholder="Summarize your tax or compliance question..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0B192C]"
                  />

                  {chatError && <p className="text-[11px] text-red-700">{chatError}</p>}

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
