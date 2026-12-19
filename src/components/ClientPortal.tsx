import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Archive,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  FileText,
  Headset,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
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
import {
  ASSESSMENT_YEARS,
  CONSULTATION_SLOTS,
  DOCUMENT_CATEGORIES,
  PAN_INDIA_CITIES,
  type AdminAccount,
  type AdminNotification,
  type ConsultationBooking,
  type ConsultationSlot,
  type ConsultationStatus,
  type DeskAgent,
  type DeskLead,
  type DeskLeadStatus,
  type DocumentCategory,
  type DocumentStatus,
  type PortalDocument,
  type SupportMessage,
  type SupportThread,
  type ThreadStatus,
  type ThreadUrgency,
  type UserProfile,
} from '@/src/types/firm';
import { FIRM_NAME, buildWhatsAppUrl } from '@/src/data/firmData';
import {
  ADMIN_EMAILS,
  OperationType,
  checkAdminAccess,
  db,
  fetchDeskAgentProfile,
  handleFirestoreError,
  isAdminUser,
  provisionStaffLoginAccount,
  sendPasswordReset,
  signInWithGoogle,
  signOutUser,
} from '@/src/lib/firebase';
import { getCurrentFinancialYear, getFinancialYearRangeLabel } from '@/src/lib/financialYear';
import { dispatchAdminNotification } from '@/src/lib/notifications';
import {
  AdminDashboardView,
  type AdminSectionTab,
  type GeneratedStaffCredentials,
} from '@/src/components/AdminDashboardView';
import { DeskAgentWorkspace, type DeskSectionTab } from '@/src/components/DeskAgentWorkspace';
import type { LoginRoleMode } from '@/src/components/LoginPage';

interface ClientPortalProps {
  user: User | null;
  authReady: boolean;
  refreshSignal: number;
  preferredRole?: LoginRoleMode;
}

type PortalTab =
  | 'client-home'
  | 'vault'
  | 'bookings'
  | 'queries'
  | DeskSectionTab
  | AdminSectionTab;

async function computeSha256Hex(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const digest = await window.crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function renderDocumentStatus(status: DocumentStatus) {
  switch (status) {
    case 'verified':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Verified by CA Partner
        </span>
      );
    case 'under_review':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9F7512]">
          <Clock className="w-3.5 h-3.5" />
          Under Partner Review
        </span>
      );
    case 'action_required':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
          <AlertTriangle className="w-3.5 h-3.5" />
          Action Required
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
          <FileCheck2 className="w-3.5 h-3.5" />
          Submitted to Vault
        </span>
      );
  }
}

function renderBookingStatus(status: ConsultationStatus) {
  switch (status) {
    case 'confirmed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Confirmed Slot
        </span>
      );
    case 'completed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B192C]">
          <ShieldCheck className="w-3.5 h-3.5" />
          Completed
        </span>
      );
    case 'cancelled':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          Cancelled
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9F7512]">
          <Clock className="w-3.5 h-3.5" />
          Pending Partner Confirmation
        </span>
      );
  }
}

export function ClientPortal({
  user,
  authReady,
  refreshSignal,
  preferredRole = 'client',
}: ClientPortalProps) {
  const [isDynamicAdmin, setIsDynamicAdmin] = useState(false);
  const isAdmin = isAdminUser(user) || isDynamicAdmin;
  const [deskAgent, setDeskAgent] = useState<DeskAgent | null>(null);
  const [smtpConfigured, setSmtpConfigured] = useState<boolean | null>(null);

  const [activeTab, setActiveTab] = useState<PortalTab>(() => {
    if (isAdminUser(user)) return 'admin-home';
    if (preferredRole === 'desk') return 'desk-home';
    return 'client-home';
  });

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [companyName, setCompanyName] = useState('');
  const [panOrGstin, setPanOrGstin] = useState('');
  const [profileCity, setProfileCity] = useState('Online / Video (PAN-India)');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  // Client collections
  const [documents, setDocuments] = useState<PortalDocument[]>([]);
  const [bookings, setBookings] = useState<ConsultationBooking[]>([]);
  const [clientThreads, setClientThreads] = useState<SupportThread[]>([]);

  // Admin collections
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminDocuments, setAdminDocuments] = useState<PortalDocument[]>([]);
  const [adminBookings, setAdminBookings] = useState<ConsultationBooking[]>([]);
  const [adminThreads, setAdminThreads] = useState<SupportThread[]>([]);
  const [adminLeads, setAdminLeads] = useState<DeskLead[]>([]);
  const [deskAgents, setDeskAgents] = useState<DeskAgent[]>([]);
  const [adminAccounts, setAdminAccounts] = useState<AdminAccount[]>([]);
  const [adminNotifications, setAdminNotifications] = useState<AdminNotification[]>([]);

  // Desk Agent assigned collections
  const [deskLeads, setDeskLeads] = useState<DeskLead[]>([]);
  const [deskThreads, setDeskThreads] = useState<SupportThread[]>([]);
  const [deskBookings, setDeskBookings] = useState<ConsultationBooking[]>([]);

  const [loadingPortal, setLoadingPortal] = useState(false);

  const [categoryFilter, setCategoryFilter] = useState<'All' | DocumentCategory>('All');
  const [yearFilter, setYearFilter] = useState<string>('All');

  // Document upload form state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<DocumentCategory>('Income Tax & ITR');
  const [docYear, setDocYear] = useState<string>(ASSESSMENT_YEARS[1]);
  const [docNotes, setDocNotes] = useState('');
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [localBlobUrls, setLocalBlobUrls] = useState<Record<string, string>>({});

  // Client booking reschedule inline state
  const [editingBookingId, setEditingBookingId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editSlot, setEditSlot] = useState<ConsultationSlot>('10:00 AM IST');
  const [editNotes, setEditNotes] = useState('');

  // Shared live thread conversation state
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [threadMessages, setThreadMessages] = useState<SupportMessage[]>([]);
  const [portalReplyText, setPortalReplyText] = useState('');
  const [sendingPortalReply, setSendingPortalReply] = useState(false);

  // Client new query inside portal (requires Name, Phone, Email)
  const [queryContactName, setQueryContactName] = useState('');
  const [queryContactPhone, setQueryContactPhone] = useState('');
  const [queryContactEmail, setQueryContactEmail] = useState('');
  const [newQuerySubject, setNewQuerySubject] = useState('');
  const [newQueryUrgency, setNewQueryUrgency] = useState<ThreadUrgency>('Standard Query');
  const [newQueryBody, setNewQueryBody] = useState('');
  const [newQueryError, setNewQueryError] = useState<string | null>(null);

  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      if (!queryContactName && user.displayName) setQueryContactName(user.displayName.slice(0, 100));
      if (!queryContactEmail && user.email) setQueryContactEmail(user.email.slice(0, 120));
    }
  }, [user, queryContactName, queryContactEmail]);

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

  useEffect(() => {
    let active = true;
    if (!authReady || !user || !user.emailVerified || isAdmin) {
      setDeskAgent(null);
      return;
    }
    void fetchDeskAgentProfile(user).then((agent) => {
      if (!active) return;
      setDeskAgent(agent);
      if (agent && (preferredRole === 'desk' || !activeTab.startsWith('admin-'))) {
        setActiveTab((prev) =>
          prev === 'client-home' || prev === 'vault' || prev.startsWith('desk-')
            ? prev.startsWith('desk-')
              ? prev
              : 'desk-home'
            : prev,
        );
      }
    });
    return () => {
      active = false;
    };
  }, [authReady, user, isAdmin, preferredRole, activeTab]);

  useEffect(() => {
    if (!isAdmin) return;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { smtpConfigured?: boolean } | null) => {
        if (data && typeof data.smtpConfigured === 'boolean') {
          setSmtpConfigured(data.smtpConfigured);
        }
      })
      .catch(() => setSmtpConfigured(false));
  }, [isAdmin]);

  const prevIsAdminRef = useRef(isAdmin);
  useEffect(() => {
    if (isAdmin && !prevIsAdminRef.current) {
      setActiveTab('admin-home');
    } else if (!isAdmin && prevIsAdminRef.current) {
      setActiveTab(deskAgent ? 'desk-home' : 'client-home');
    }
    prevIsAdminRef.current = isAdmin;
  }, [isAdmin, deskAgent]);

  const handleSwitchAccount = async () => {
    setAuthError(null);
    const result = await signInWithGoogle();
    if (result.error) {
      setAuthError(result.error);
    }
  };

  const ensureUserProfile = useCallback(async (currentUser: User) => {
    const userPath = `users/${currentUser.uid}`;
    try {
      const ref = doc(db, 'users', currentUser.uid);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data() as UserProfile;
        setProfile(data);
        setCompanyName(data.companyName || '');
        setPanOrGstin(data.panOrGstin || '');
        setProfileCity(
          data.city && PAN_INDIA_CITIES.includes(data.city)
            ? data.city
            : 'Online / Video (PAN-India)',
        );
      } else {
        const initialName = (currentUser.displayName || currentUser.email || 'Client').slice(
          0,
          100,
        );
        const initialEmail = (currentUser.email || '').slice(0, 120);
        await setDoc(ref, {
          uid: currentUser.uid,
          displayName: initialName,
          email: initialEmail,
          companyName: '',
          panOrGstin: '',
          city: 'Online / Video (PAN-India)',
          role: 'client',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        void dispatchAdminNotification({
          eventType: 'user_registered',
          actorName: initialName,
          actorEmail: initialEmail,
          summary: `New verified portal account activated (${initialName})`,
          details: {
            'User UID': currentUser.uid,
            Email: initialEmail,
            'Auth Provider': currentUser.providerData?.[0]?.providerId || 'firebase',
          },
        });

        const createdSnap = await getDoc(ref);
        if (createdSnap.exists()) {
          setProfile(createdSnap.data() as UserProfile);
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, userPath);
    }
  }, []);

  const loadPortalData = useCallback(
    async (currentUser: User, currentAgent: DeskAgent | null, adminFlag: boolean) => {
      setLoadingPortal(true);
      try {
        const docsSnap = await getDocs(
          query(collection(db, 'portalDocuments'), where('ownerId', '==', currentUser.uid), limit(50)),
        );
        const loadedDocs = docsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PortalDocument, 'id'>),
        }));
        loadedDocs.sort(
          (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0),
        );
        setDocuments(loadedDocs);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'portalDocuments');
      }

      try {
        const bookingsSnap = await getDocs(
          query(collection(db, 'consultations'), where('ownerId', '==', currentUser.uid), limit(40)),
        );
        const loadedBookings = bookingsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ConsultationBooking, 'id'>),
        }));
        loadedBookings.sort(
          (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0),
        );
        setBookings(loadedBookings);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'consultations');
      }

      if (adminFlag) {
        try {
          const [
            allUsersSnap,
            allDocsSnap,
            allBookingsSnap,
            allAgentsSnap,
            allAdminsSnap,
            allLeadsSnap,
            notifSnap,
          ] = await Promise.all([
            getDocs(query(collection(db, 'users'), limit(200))),
            getDocs(query(collection(db, 'portalDocuments'), orderBy('createdAt', 'desc'), limit(100))),
            getDocs(query(collection(db, 'consultations'), orderBy('createdAt', 'desc'), limit(100))),
            getDocs(query(collection(db, 'deskAgents'), limit(50))),
            getDocs(query(collection(db, 'admins'), limit(50))),
            getDocs(query(collection(db, 'deskLeads'), orderBy('createdAt', 'desc'), limit(100))),
            getDocs(
              query(collection(db, 'adminNotifications'), orderBy('createdAt', 'desc'), limit(50)),
            ),
          ]);
          const loadedUsers = allUsersSnap.docs.map((d) => d.data() as UserProfile);
          loadedUsers.sort(
            (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0),
          );
          setAdminUsers(loadedUsers);

          setAdminDocuments(
            allDocsSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<PortalDocument, 'id'>),
            })),
          );
          setAdminBookings(
            allBookingsSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<ConsultationBooking, 'id'>),
            })),
          );
          const loadedAgents = allAgentsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<DeskAgent, 'id'>),
          }));
          loadedAgents.sort((a, b) => a.fullName.localeCompare(b.fullName));
          setDeskAgents(loadedAgents);

          const loadedAdmins = allAdminsSnap.docs
            .map((d) => ({
              id: d.id,
              ...(d.data() as Omit<AdminAccount, 'id'>),
            }))
            .filter(
              (item) =>
                typeof item.email === 'string' &&
                item.email.includes('@') &&
                !ADMIN_EMAILS.includes(item.email.trim().toLowerCase()),
            );
          loadedAdmins.sort((a, b) => (a.fullName || a.email).localeCompare(b.fullName || b.email));
          setAdminAccounts(loadedAdmins);

          setAdminLeads(
            allLeadsSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<DeskLead, 'id'>),
            })),
          );
          setAdminNotifications(
            notifSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<AdminNotification, 'id'>),
            })),
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, 'admin-collections');
        }
      } else if (currentAgent && currentUser.email) {
        const agentEmail = currentUser.email.trim().toLowerCase();
        try {
          const [assignedBookingsSnap, activeAgentsSnap] = await Promise.all([
            getDocs(
              query(
                collection(db, 'consultations'),
                where('assignedAgentEmail', '==', agentEmail),
                limit(60),
              ),
            ),
            getDocs(query(collection(db, 'deskAgents'), limit(50))),
          ]);
          const items = assignedBookingsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ConsultationBooking, 'id'>),
          }));
          items.sort(
            (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0),
          );
          setDeskBookings(items);

          const loadedAgents = activeAgentsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<DeskAgent, 'id'>),
          }));
          loadedAgents.sort((a, b) => a.fullName.localeCompare(b.fullName));
          setDeskAgents(loadedAgents);
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, 'desk-agent-collections');
        }
      }

      setLoadingPortal(false);
    },
    [],
  );

  useEffect(() => {
    if (!authReady || !user) return;
    void ensureUserProfile(user);
    void loadPortalData(user, deskAgent, isAdmin);
  }, [authReady, user, deskAgent, isAdmin, refreshSignal, ensureUserProfile, loadPortalData]);

  // Live subscriptions for threads, leads, notifications
  const uid = user?.uid;
  const userEmailLower = user?.email ? user.email.trim().toLowerCase() : '';

  useEffect(() => {
    if (!authReady || !uid) {
      setClientThreads([]);
      setAdminThreads([]);
      setAdminLeads([]);
      setDeskLeads([]);
      setDeskThreads([]);
      return;
    }

    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'supportThreads'), where('ownerId', '==', uid), limit(30)),
        (snap) => {
          const items = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SupportThread, 'id'>),
          }));
          items.sort(
            (a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0),
          );
          setClientThreads(items);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'supportThreads'),
      ),
    );

    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'supportThreads'), orderBy('updatedAt', 'desc'), limit(60)),
          (snap) => {
            setAdminThreads(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<SupportThread, 'id'>),
              })),
            );
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'supportThreads'),
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'deskLeads'), orderBy('createdAt', 'desc'), limit(100)),
          (snap) => {
            setAdminLeads(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<DeskLead, 'id'>),
              })),
            );
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'deskLeads'),
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'adminNotifications'), orderBy('createdAt', 'desc'), limit(50)),
          (snap) => {
            setAdminNotifications(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<AdminNotification, 'id'>),
              })),
            );
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'adminNotifications'),
        ),
      );
    } else if (deskAgent && userEmailLower) {
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'deskLeads'),
            where('assignedAgentEmail', '==', userEmailLower),
            limit(60),
          ),
          (snap) => {
            const items = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<DeskLead, 'id'>),
            }));
            items.sort(
              (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0),
            );
            setDeskLeads(items);
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'deskLeads'),
        ),
      );
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'supportThreads'),
            where('assignedAgentEmail', '==', userEmailLower),
            limit(60),
          ),
          (snap) => {
            const items = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<SupportThread, 'id'>),
            }));
            items.sort(
              (a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0),
            );
            setDeskThreads(items);
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'supportThreads'),
        ),
      );
    }

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [authReady, uid, isAdmin, deskAgent, userEmailLower]);

  useEffect(() => {
    if (!authReady || !uid || !selectedThreadId) {
      setThreadMessages([]);
      return;
    }
    const path = `supportThreads/${selectedThreadId}/messages`;
    const msgQ = query(collection(db, path), orderBy('createdAt', 'asc'), limit(50));
    return onSnapshot(
      msgQ,
      (snap) => {
        setThreadMessages(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SupportMessage, 'id'>),
          })),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, path),
    );
  }, [authReady, uid, selectedThreadId]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    setProfileNotice(null);
    const path = `users/${user.uid}`;
    const cleanCompany = companyName.trim().slice(0, 120);
    const cleanPan = panOrGstin.trim().toUpperCase().slice(0, 20);
    const cleanCity = profileCity.trim().slice(0, 80);

    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: (profile?.displayName || user.displayName || 'Client').slice(0, 100),
        companyName: cleanCompany,
        panOrGstin: cleanPan,
        city: cleanCity,
        updatedAt: serverTimestamp(),
      });

      void dispatchAdminNotification({
        eventType: 'entity_profile_updated',
        actorName: profile?.displayName || user.displayName || user.email || 'Client',
        actorEmail: user.email || '',
        summary: `Updated entity profile (${cleanCompany || 'Individual'})`,
        details: {
          'Entity Name': cleanCompany || 'Not provided',
          'PAN / GSTIN': cleanPan || 'Not provided',
          Jurisdiction: cleanCity,
        },
      });

      setProfileNotice('Entity profile saved & admin notified.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUploadDocument = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setUploadError(null);

    if (!selectedFile) {
      setUploadError('Please choose a PDF, Excel, CSV, or ZIP document to register.');
      return;
    }
    if (selectedFile.size <= 0 || selectedFile.size > 52428800) {
      setUploadError('File size must be between 1 byte and 50 MB.');
      return;
    }
    const cleanTitle = docTitle.trim();
    if (cleanTitle.length < 2 || cleanTitle.length > 120) {
      setUploadError('Document title must be 2 to 120 characters.');
      return;
    }

    setUploadingDoc(true);
    try {
      const checksum = await computeSha256Hex(selectedFile);
      const docId = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const path = `portalDocuments/${docId}`;
      const ownerName = (user.displayName || user.email || 'Client').slice(0, 100);
      const ownerEmail = (user.email || '').slice(0, 120);
      const cleanNotes = docNotes.trim().slice(0, 1000);

      try {
        await setDoc(doc(db, 'portalDocuments', docId), {
          ownerId: user.uid,
          ownerName,
          ownerEmail,
          title: cleanTitle,
          category: docCategory,
          assessmentYear: docYear,
          fileName: selectedFile.name.slice(0, 160),
          fileSizeBytes: Math.max(1, Math.floor(selectedFile.size)),
          mimeType: (selectedFile.type || 'application/octet-stream').slice(0, 100),
          checksumSha256: checksum.slice(0, 64),
          clientNotes: cleanNotes,
          partnerRemarks: '',
          status: 'submitted',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }

      void dispatchAdminNotification({
        eventType: 'portal_document_submitted',
        actorName: ownerName,
        actorEmail: ownerEmail,
        summary: `Portal Form/Document uploaded: ${cleanTitle} (${docCategory} · ${docYear})`,
        details: {
          'Document ID': docId,
          Title: cleanTitle,
          Category: docCategory,
          'Assessment Year': docYear,
          'File Name': selectedFile.name,
          'File Size': formatFileSize(selectedFile.size),
          'SHA-256 Checksum': checksum.slice(0, 32) + '…',
          'Client Notes': cleanNotes || 'None',
        },
      });

      const objectUrl = URL.createObjectURL(selectedFile);
      setLocalBlobUrls((prev) => ({ ...prev, [docId]: objectUrl }));
      setSelectedFile(null);
      setDocTitle('');
      setDocNotes('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      await loadPortalData(user, deskAgent, isAdmin);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload registration failed.');
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDeleteDocument = async (docItem: PortalDocument) => {
    if (!user) return;
    const path = `portalDocuments/${docItem.id}`;
    try {
      await deleteDoc(doc(db, 'portalDocuments', docItem.id));
      await loadPortalData(user, deskAgent, isAdmin);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleSaveBookingReschedule = async (bookingId: string) => {
    if (!user) return;
    const path = `consultations/${bookingId}`;
    try {
      await updateDoc(doc(db, 'consultations', bookingId), {
        preferredDate: editDate,
        preferredSlot: editSlot,
        notes: editNotes.trim().slice(0, 1000),
        updatedAt: serverTimestamp(),
      });
      setEditingBookingId(null);
      await loadPortalData(user, deskAgent, isAdmin);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    if (!user) return;
    const path = `consultations/${bookingId}`;
    try {
      await updateDoc(doc(db, 'consultations', bookingId), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      await loadPortalData(user, deskAgent, isAdmin);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleAdminUpdateDocument = async (
    docId: string,
    status: DocumentStatus,
    remarks: string,
  ) => {
    if (!user || !isAdmin) return;
    const path = `portalDocuments/${docId}`;
    try {
      await updateDoc(doc(db, 'portalDocuments', docId), {
        status,
        partnerRemarks: remarks.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      });
      await loadPortalData(user, deskAgent, isAdmin);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleUpdateBookingStatus = async (bookingId: string, status: ConsultationStatus) => {
    if (!user || (!isAdmin && !deskAgent)) return;
    const path = `consultations/${bookingId}`;
    try {
      await updateDoc(doc(db, 'consultations', bookingId), {
        status,
        updatedAt: serverTimestamp(),
      });
      await loadPortalData(user, deskAgent, isAdmin);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleAssignBookingAgent = async (bookingId: string, agentEmail: string) => {
    if (!user || !isAdmin) return;
    const agent = deskAgents.find((a) => a.email === agentEmail) || null;
    const path = `consultations/${bookingId}`;
    try {
      await updateDoc(doc(db, 'consultations', bookingId), {
        assignedAgentEmail: agent ? agent.email : '',
        assignedAgentName: agent ? agent.fullName : '',
        updatedAt: serverTimestamp(),
      });
      if (agent) {
        const bk = adminBookings.find((b) => b.id === bookingId);
        void dispatchAdminNotification({
          eventType: 'lead_assigned',
          actorName: agent.fullName,
          actorEmail: agent.email,
          actorPhone: agent.phone,
          summary: `Consultation ${bookingId} (${bk?.fullName || 'Client'}) assigned to ${agent.fullName}`,
          details: {
            'Booking Ref': bookingId,
            Client: bk ? `${bk.fullName} (${bk.email} / ${bk.phone})` : 'Client',
            'Assigned Agent': `${agent.fullName} (${agent.email})`,
          },
        });
      }
      await loadPortalData(user, deskAgent, isAdmin);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleCreatePortalThread = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setNewQueryError(null);

    const cleanName = queryContactName.trim();
    const cleanPhone = queryContactPhone.trim();
    const cleanEmail = queryContactEmail.trim();
    const subj = newQuerySubject.trim();
    const body = newQueryBody.trim();

    if (cleanName.length < 2) {
      setNewQueryError('Please enter your Full Name before starting a Live CA Desk query.');
      return;
    }
    if (cleanPhone.length < 7 || cleanPhone.length > 20) {
      setNewQueryError('Please enter a valid Phone / WhatsApp number before submitting.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setNewQueryError('Please enter a valid Email address before submitting.');
      return;
    }
    if (subj.length < 2 || body.length < 1) {
      setNewQueryError('Please enter both Subject and Query description.');
      return;
    }

    const threadId = `th_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const leadId = `lead_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const path = `supportThreads/${threadId}`;

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'supportThreads', threadId), {
        ownerId: user.uid,
        ownerName: cleanName.slice(0, 100),
        ownerEmail: cleanEmail.slice(0, 120),
        ownerPhone: cleanPhone.slice(0, 20),
        subject: subj.slice(0, 140),
        urgency: newQueryUrgency,
        status: 'open',
        lastMessagePreview: body.slice(0, 200),
        assignedAgentEmail: '',
        assignedAgentName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'supportThreads', threadId, 'messages', messageId), {
        threadId,
        senderId: user.uid,
        senderName: cleanName.slice(0, 100),
        senderRole: isAdmin ? 'partner' : 'client',
        body: body.slice(0, 1500),
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'deskLeads', leadId), {
        ownerId: user.uid,
        fullName: cleanName.slice(0, 100),
        phone: cleanPhone.slice(0, 20),
        email: cleanEmail.slice(0, 120),
        subject: subj.slice(0, 140),
        urgency: newQueryUrgency,
        message: body.slice(0, 1500),
        source: 'portal_desk',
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
        summary: `Portal Support Lead (${newQueryUrgency}): ${subj}`,
        details: {
          'Lead ID': leadId,
          'Thread ID': threadId,
          Source: 'Client Portal Desk',
          Urgency: newQueryUrgency,
          Subject: subj,
          Message: body,
        },
      });

      setNewQuerySubject('');
      setNewQueryBody('');
      setSelectedThreadId(threadId);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const sendThreadReplyInternal = async (
    threadId: string,
    text: string,
    roleForReply: 'client' | 'partner',
  ) => {
    if (!user) return;
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const path = `supportThreads/${threadId}/messages/${messageId}`;
    const batch = writeBatch(db);
    batch.set(doc(db, 'supportThreads', threadId, 'messages', messageId), {
      threadId,
      senderId: user.uid,
      senderName: (deskAgent?.fullName || user.displayName || user.email || 'User').slice(0, 100),
      senderRole: roleForReply,
      body: text.slice(0, 1500),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'supportThreads', threadId), {
      lastMessagePreview: text.slice(0, 200),
      ...(roleForReply === 'partner' ? { status: 'in_progress' } : {}),
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const handleSendPortalReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !selectedThreadId) return;
    const text = portalReplyText.trim();
    if (!text || text.length > 1500) return;
    setSendingPortalReply(true);
    await sendThreadReplyInternal(selectedThreadId, text, 'client');
    setPortalReplyText('');
    setSendingPortalReply(false);
  };

  const handleUpdateThreadStatus = async (
    threadId: string,
    status: ThreadStatus,
    closingComment?: string,
  ) => {
    if (!isAdmin && !deskAgent) return;
    const path = `supportThreads/${threadId}`;
    try {
      await updateDoc(doc(db, 'supportThreads', threadId), {
        status,
        ...(closingComment !== undefined
          ? { closingComment: closingComment.trim().slice(0, 1000) }
          : {}),
        resolvedAt: status === 'resolved' ? serverTimestamp() : null,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleAssignThreadAgent = async (threadId: string, agentEmail: string) => {
    if (!isAdmin && !deskAgent) return;
    const normalized = agentEmail.trim().toLowerCase();
    const agent = deskAgents.find((a) => a.email.toLowerCase() === normalized && a.active) || null;
    if (!isAdmin && !agent) return;
    const path = `supportThreads/${threadId}`;
    try {
      await updateDoc(doc(db, 'supportThreads', threadId), {
        assignedAgentEmail: agent ? agent.email.toLowerCase() : '',
        assignedAgentName: agent ? agent.fullName : '',
        transferredBy: (user?.email || '').slice(0, 120),
        transferredAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (agent) {
        const th =
          adminThreads.find((t) => t.id === threadId) ||
          deskThreads.find((t) => t.id === threadId);
        void dispatchAdminNotification({
          eventType: 'lead_assigned',
          actorName: agent.fullName,
          actorEmail: agent.email,
          actorPhone: agent.phone,
          summary: `Live CA Thread "${th?.subject || threadId}" transferred to ${agent.fullName}`,
          details: {
            'Thread ID': threadId,
            'Transferred By': user?.email || 'Staff',
            Client: th ? `${th.ownerName} (${th.ownerEmail})` : 'Client',
            'Assigned Agent': `${agent.fullName} (${agent.email})`,
          },
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleAssignLeadAgent = async (lead: DeskLead, agentEmail: string) => {
    if (!isAdmin && !deskAgent) return;
    const normalized = agentEmail.trim().toLowerCase();
    const agent = deskAgents.find((a) => a.email.toLowerCase() === normalized && a.active) || null;
    if (!isAdmin && !agent) return;
    const leadPath = `deskLeads/${lead.id}`;
    try {
      await updateDoc(doc(db, 'deskLeads', lead.id), {
        assignedAgentEmail: agent ? agent.email.toLowerCase() : '',
        assignedAgentName: agent ? agent.fullName : '',
        status: agent ? (lead.status === 'new' ? 'assigned' : lead.status) : 'new',
        updatedAt: serverTimestamp(),
      });
      if (lead.threadId) {
        try {
          await updateDoc(doc(db, 'supportThreads', lead.threadId), {
            assignedAgentEmail: agent ? agent.email.toLowerCase() : '',
            assignedAgentName: agent ? agent.fullName : '',
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Linked thread may already be transferred or closed
        }
      }
      if (agent) {
        void dispatchAdminNotification({
          eventType: 'lead_assigned',
          actorName: agent.fullName,
          actorEmail: agent.email,
          actorPhone: agent.phone,
          summary: `Live CA Desk Lead "${lead.subject}" (${lead.fullName}) assigned to ${agent.fullName}`,
          details: {
            'Lead ID': lead.id,
            Client: `${lead.fullName} · ${lead.phone} · ${lead.email}`,
            'Assigned Agent': `${agent.fullName} (${agent.email})`,
          },
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, leadPath);
    }
  };

  const handleTransferLeadAgent = async (
    lead: DeskLead,
    targetAgentEmail: string,
    handoverNote = '',
  ) => {
    if (!isAdmin && !deskAgent) return;
    const normalized = targetAgentEmail.trim().toLowerCase();
    const targetAgent =
      deskAgents.find((a) => a.email.toLowerCase() === normalized && a.active) || null;
    if (!targetAgent) return;

    const leadPath = `deskLeads/${lead.id}`;
    const cleanHandover = handoverNote.trim();
    const updatedNotes = cleanHandover
      ? [lead.deskNotes, `Handover (${user?.email || 'Agent'}): ${cleanHandover}`]
          .filter(Boolean)
          .join(' | ')
          .slice(0, 1000)
      : lead.deskNotes;

    try {
      await updateDoc(doc(db, 'deskLeads', lead.id), {
        assignedAgentEmail: targetAgent.email.toLowerCase(),
        assignedAgentName: targetAgent.fullName,
        transferredBy: (user?.email || '').slice(0, 120),
        transferredAt: serverTimestamp(),
        status: lead.status === 'new' ? 'assigned' : lead.status,
        deskNotes: updatedNotes,
        updatedAt: serverTimestamp(),
      });
      if (lead.threadId) {
        try {
          await updateDoc(doc(db, 'supportThreads', lead.threadId), {
            assignedAgentEmail: targetAgent.email.toLowerCase(),
            assignedAgentName: targetAgent.fullName,
            transferredBy: (user?.email || '').slice(0, 120),
            transferredAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Linked thread may not be assigned to current desk agent
        }
      }
      void dispatchAdminNotification({
        eventType: 'lead_assigned',
        actorName: targetAgent.fullName,
        actorEmail: targetAgent.email,
        actorPhone: targetAgent.phone,
        summary: `Ticket "${lead.subject}" (${lead.fullName}) transferred to ${targetAgent.fullName}`,
        details: {
          'Lead ID': lead.id,
          'Transferred By': user?.email || 'Staff',
          'Target Agent': `${targetAgent.fullName} (${targetAgent.email})`,
          'Handover Note': cleanHandover || 'None',
        },
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, leadPath);
    }
  };

  const handleTransferBookingAgent = async (
    booking: ConsultationBooking,
    targetAgentEmail: string,
  ) => {
    if (!isAdmin && !deskAgent) return;
    const normalized = targetAgentEmail.trim().toLowerCase();
    const targetAgent =
      deskAgents.find((a) => a.email.toLowerCase() === normalized && a.active) || null;
    if (!targetAgent) return;
    const path = `consultations/${booking.id}`;
    try {
      await updateDoc(doc(db, 'consultations', booking.id), {
        assignedAgentEmail: targetAgent.email.toLowerCase(),
        assignedAgentName: targetAgent.fullName,
        transferredBy: (user?.email || '').slice(0, 120),
        transferredAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void dispatchAdminNotification({
        eventType: 'lead_assigned',
        actorName: targetAgent.fullName,
        actorEmail: targetAgent.email,
        actorPhone: targetAgent.phone,
        summary: `Consultation ${booking.id} (${booking.fullName}) transferred to ${targetAgent.fullName}`,
        details: {
          'Booking Ref': booking.id,
          'Transferred By': user?.email || 'Staff',
          'Target Agent': `${targetAgent.fullName} (${targetAgent.email})`,
        },
      });
      await loadPortalData(user!, deskAgent, isAdmin);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleUpdateLeadStatus = async (
    leadId: string,
    status: DeskLeadStatus,
    deskNotes: string,
    closingComment?: string,
  ) => {
    if (!isAdmin && !deskAgent) return;
    const path = `deskLeads/${leadId}`;
    try {
      await updateDoc(doc(db, 'deskLeads', leadId), {
        status,
        deskNotes: deskNotes.trim().slice(0, 1000),
        ...(closingComment !== undefined
          ? { closingComment: closingComment.trim().slice(0, 1000) }
          : {}),
        resolvedAt: status === 'resolved' ? serverTimestamp() : null,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeleteLead = async (leadId: string) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'deskLeads', leadId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `deskLeads/${leadId}`);
    }
  };

  const handleAddDeskAgent = async (payload: {
    fullName: string;
    email: string;
    phone: string;
    specialization: string;
    officeLocation: string;
    customPassword?: string;
  }): Promise<{ error: string | null; credentials?: GeneratedStaffCredentials }> => {
    if (!user || !isAdmin) return { error: 'Admin privileges required.' };
    const emailId = payload.email.trim().toLowerCase();
    const cleanName = payload.fullName.trim().slice(0, 100);
    const cleanPhone = payload.phone.trim().slice(0, 20);
    const path = `deskAgents/${emailId}`;

    try {
      const authRes = await provisionStaffLoginAccount(
        emailId,
        cleanName,
        payload.customPassword,
      );
      if (authRes.error) {
        return { error: authRes.error };
      }

      await setDoc(doc(db, 'deskAgents', emailId), {
        email: emailId,
        fullName: cleanName,
        phone: cleanPhone,
        specialization: payload.specialization.trim().slice(0, 100),
        officeLocation: payload.officeLocation.trim().slice(0, 80),
        active: true,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      void dispatchAdminNotification({
        eventType: 'staff_account_provisioned',
        actorName: cleanName,
        actorEmail: emailId,
        actorPhone: cleanPhone,
        summary: `CA Desk Agent login provisioned for ${cleanName} (${emailId})`,
        details: {
          Role: 'CA Desk Agent',
          'Login Email': emailId,
          Specialization: payload.specialization,
          Office: payload.officeLocation,
          'Auth Status': authRes.alreadyExisted
            ? 'Existing Firebase Auth user linked'
            : 'New Firebase Auth login generated',
        },
      });

      await loadPortalData(user, deskAgent, isAdmin);
      return {
        error: null,
        credentials: {
          role: 'CA Desk Agent',
          fullName: cleanName,
          email: emailId,
          password: authRes.password,
          alreadyExisted: authRes.alreadyExisted,
          verificationSent: authRes.verificationSent,
        },
      };
    } catch (err) {
      return { error: err instanceof Error ? err.message : `Failed to save ${path}` };
    }
  };

  const handleToggleDeskAgentActive = async (agent: DeskAgent) => {
    if (!user || !isAdmin) return;
    try {
      await updateDoc(doc(db, 'deskAgents', agent.email), {
        active: !agent.active,
        updatedAt: serverTimestamp(),
      });
      await loadPortalData(user, deskAgent, isAdmin);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `deskAgents/${agent.email}`);
    }
  };

  const handleDeleteDeskAgent = async (agentEmail: string) => {
    if (!user || !isAdmin) return;
    try {
      await deleteDoc(doc(db, 'deskAgents', agentEmail));
      await loadPortalData(user, deskAgent, isAdmin);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `deskAgents/${agentEmail}`);
    }
  };

  const handleAddAdminAccount = async (payload: {
    fullName: string;
    email: string;
    phone: string;
    designation: string;
    customPassword?: string;
  }): Promise<{ error: string | null; credentials?: GeneratedStaffCredentials }> => {
    if (!user || !isAdmin) return { error: 'Admin privileges required.' };
    const emailId = payload.email.trim().toLowerCase();
    if (ADMIN_EMAILS.includes(emailId)) {
      return { error: `${emailId} is already a protected Root Partner Admin.` };
    }
    const cleanName = payload.fullName.trim().slice(0, 100);
    const cleanPhone = payload.phone.trim().slice(0, 20);
    const path = `admins/${emailId}`;

    try {
      const authRes = await provisionStaffLoginAccount(
        emailId,
        cleanName,
        payload.customPassword,
      );
      if (authRes.error) {
        return { error: authRes.error };
      }

      await setDoc(doc(db, 'admins', emailId), {
        email: emailId,
        fullName: cleanName,
        phone: cleanPhone,
        designation: payload.designation.trim().slice(0, 100),
        active: true,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      void dispatchAdminNotification({
        eventType: 'staff_account_provisioned',
        actorName: cleanName,
        actorEmail: emailId,
        actorPhone: cleanPhone,
        summary: `Admin portal login provisioned for ${cleanName} (${emailId})`,
        details: {
          Role: 'Firm Admin',
          'Login Email': emailId,
          Designation: payload.designation,
          'Auth Status': authRes.alreadyExisted
            ? 'Existing Firebase Auth user linked'
            : 'New Firebase Auth login generated',
        },
      });

      await loadPortalData(user, deskAgent, isAdmin);
      return {
        error: null,
        credentials: {
          role: 'Admin',
          fullName: cleanName,
          email: emailId,
          password: authRes.password,
          alreadyExisted: authRes.alreadyExisted,
          verificationSent: authRes.verificationSent,
        },
      };
    } catch (err) {
      return { error: err instanceof Error ? err.message : `Failed to save ${path}` };
    }
  };

  const handleToggleAdminAccountActive = async (adminAcc: AdminAccount) => {
    if (!user || !isAdmin) return;
    try {
      await updateDoc(doc(db, 'admins', adminAcc.email), {
        active: !adminAcc.active,
        updatedAt: serverTimestamp(),
      });
      await loadPortalData(user, deskAgent, isAdmin);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `admins/${adminAcc.email}`);
    }
  };

  const handleDeleteAdminAccount = async (adminEmail: string) => {
    if (!user || !isAdmin) return;
    const normalized = adminEmail.trim().toLowerCase();
    if (ADMIN_EMAILS.includes(normalized)) return;
    try {
      await deleteDoc(doc(db, 'admins', normalized));
      await loadPortalData(user, deskAgent, isAdmin);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `admins/${normalized}`);
    }
  };

  const handleSendStaffResetEmail = async (email: string): Promise<{ error: string | null }> => {
    return sendPasswordReset(email);
  };

  const filteredDocuments = useMemo(() => {
    return documents.filter((d) => {
      const catMatch = categoryFilter === 'All' || d.category === categoryFilter;
      const yearMatch = yearFilter === 'All' || d.assessmentYear === yearFilter;
      return catMatch && yearMatch;
    });
  }, [documents, categoryFilter, yearFilter]);

  const activeClientThread = clientThreads.find((t) => t.id === selectedThreadId) || null;

  const currentFY = useMemo(() => getCurrentFinancialYear(), []);

  const navMenuGroups = useMemo(() => {
    if (isAdmin) {
      return [
        {
          heading: 'Firm Admin Workspace',
          items: [
            {
              id: 'admin-home' as PortalTab,
              label: 'Admin Dashboard',
              icon: LayoutDashboard,
              count: undefined,
            },
            {
              id: 'admin-agent-insights' as PortalTab,
              label: 'Agent Insights & Transfers',
              icon: Users,
              count: deskAgents.filter((a) => a.active).length,
            },
            {
              id: 'admin-closed-bin' as PortalTab,
              label: 'Closed Calls Bin (FY)',
              icon: Archive,
              count: undefined,
            },
            {
              id: 'admin-bookings' as PortalTab,
              label: 'Consultations',
              icon: CalendarCheck,
              count: adminBookings.length,
            },
            {
              id: 'admin-desk' as PortalTab,
              label: 'Live Desk & Leads',
              icon: Headset,
              count: adminLeads.length,
            },
            {
              id: 'admin-docs' as PortalTab,
              label: 'Portal Docs',
              icon: FileText,
              count: adminDocuments.length,
            },
            {
              id: 'admin-agents' as PortalTab,
              label: 'Staff & Logins',
              icon: UserPlus,
              count: deskAgents.length + adminAccounts.length,
            },
          ],
        },
        {
          heading: 'Personal Access Add-ons',
          items: [
            {
              id: 'vault' as PortalTab,
              label: 'My Documents',
              icon: FileText,
              count: documents.length,
            },
            {
              id: 'bookings' as PortalTab,
              label: 'My Bookings',
              icon: CalendarCheck,
              count: bookings.length,
            },
            {
              id: 'queries' as PortalTab,
              label: 'My Support',
              icon: MessageCircle,
              count: clientThreads.length,
            },
          ],
        },
      ];
    }

    if (deskAgent) {
      return [
        {
          heading: 'Live CA Agent Desk',
          items: [
            {
              id: 'desk-home' as PortalTab,
              label: 'Agent Dashboard',
              icon: LayoutDashboard,
              count: undefined,
            },
            {
              id: 'desk-leads' as PortalTab,
              label: 'Assigned Tickets',
              icon: UserCheck,
              count: deskLeads.length,
            },
            {
              id: 'desk-queries' as PortalTab,
              label: 'Live Support Chats',
              icon: Headset,
              count: deskThreads.length,
            },
            {
              id: 'desk-closed' as PortalTab,
              label: 'Closed Deals (FY)',
              icon: Archive,
              count: undefined,
            },
            {
              id: 'desk-bookings' as PortalTab,
              label: 'Assigned Bookings',
              icon: CalendarCheck,
              count: deskBookings.length,
            },
          ],
        },
        {
          heading: 'Personal Access Add-ons',
          items: [
            {
              id: 'vault' as PortalTab,
              label: 'My Documents',
              icon: FileText,
              count: documents.length,
            },
            {
              id: 'bookings' as PortalTab,
              label: 'My Bookings',
              icon: CalendarCheck,
              count: bookings.length,
            },
          ],
        },
      ];
    }

    return [
      {
        heading: 'Client Workspace',
        items: [
          {
            id: 'client-home' as PortalTab,
            label: 'Client Overview',
            icon: LayoutDashboard,
            count: undefined,
          },
          {
            id: 'vault' as PortalTab,
            label: 'Document Vault',
            icon: FileText,
            count: documents.length,
          },
          {
            id: 'bookings' as PortalTab,
            label: 'My Bookings',
            icon: CalendarCheck,
            count: bookings.length,
          },
          {
            id: 'queries' as PortalTab,
            label: 'Live CA Support',
            icon: Headset,
            count: clientThreads.length,
          },
        ],
      },
    ];
  }, [
    isAdmin,
    deskAgent,
    deskAgents,
    adminBookings.length,
    adminLeads.length,
    adminDocuments.length,
    adminAccounts.length,
    deskLeads.length,
    deskThreads.length,
    deskBookings.length,
    documents.length,
    bookings.length,
    clientThreads.length,
  ]);

  const activeCommandMeta = useMemo(() => {
    const map: Record<PortalTab, { title: string; subtitle: string }> = {
      'admin-home': {
        title: 'Admin Dashboard Homepage',
        subtitle:
          'Firm-wide summary across consultations, registered users, bookings, Live CA Agents, and Financial Year closed calls.',
      },
      'admin-agent-insights': {
        title: 'Live CA Agent Insights & Lead Transfers',
        subtitle:
          'Inspect per-agent assigned queries, closed deals with closing comments, and transfer tickets between agents.',
      },
      'admin-closed-bin': {
        title: `Closed Calls Bin (${currentFY})`,
        subtitle: `Financial Year archive starting April 1 (${getFinancialYearRangeLabel(currentFY)}) with client queries, handling agents, and closing comments.`,
      },
      'admin-bookings': {
        title: 'Consultation Bookings & Client Details',
        subtitle:
          'Review every entered consultation form, update status, and assign or transfer bookings.',
      },
      'admin-desk': {
        title: 'Live CA Desk Leads & Real-Time Threads',
        subtitle:
          'Assign Live CA Desk leads one-by-one, reply in live chats, and record closing comments.',
      },
      'admin-docs': {
        title: 'Client Portal Documents & Forms',
        subtitle: 'Inspect uploaded compliance filings, SHA-256 checksums, and partner remarks.',
      },
      'admin-agents': {
        title: 'Staff & Authorized Admin Logins',
        subtitle:
          'Create and generate credentials for Live CA Desk Agents and Firm Admins.',
      },
      'desk-home': {
        title: 'Live CA Agent Dashboard Board',
        subtitle: `Daily, Weekly & Monthly query overview, total assigned tickets, and ${currentFY} closed queries.`,
      },
      'desk-leads': {
        title: 'Assigned Tickets & Leads',
        subtitle:
          'Manage assigned queries, record closing comments, or transfer tickets to another active Live CA Agent.',
      },
      'desk-queries': {
        title: 'Assigned Live Support Chats',
        subtitle:
          'Respond to clients in real time, transfer active threads, or close deals with a comment.',
      },
      'desk-closed': {
        title: `Closed Deals & Queries (${currentFY})`,
        subtitle: `All queries you resolved in ${currentFY} (${getFinancialYearRangeLabel(currentFY)}) with client details and closing comments.`,
      },
      'desk-bookings': {
        title: 'Assigned Consultation Bookings',
        subtitle: 'Coordinate scheduled appointments or transfer consultations to a colleague.',
      },
      'client-home': {
        title: 'Client Compliance Dashboard',
        subtitle:
          'Overview of your entity profile, shared compliance documents, consultation appointments, and Live CA Support.',
      },
      vault: {
        title: 'Compliance Document Vault',
        subtitle: 'Register SHA-256 verified filings and track partner remarks.',
      },
      bookings: {
        title: 'My Consultation Bookings',
        subtitle: 'Manage scheduled advisory sessions and reschedule pending slots.',
      },
      queries: {
        title: 'Live CA Desk Support',
        subtitle: 'Submit new queries and track responses from CA Partners and Desk Agents.',
      },
    };
    return map[activeTab] || map['client-home'];
  }, [activeTab, currentFY]);

  if (!user) {
    return null;
  }

  return (
    <section id="portal" className="py-10 lg:py-14 bg-slate-50 border-b border-slate-200 min-h-[75vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-start gap-6">
          <aside
            aria-label="Role-scoped dashboard navigation"
            className="w-full lg:w-72 shrink-0 bg-white border border-slate-200 rounded-xl p-4 space-y-5 lg:sticky lg:top-24"
          >
            <div className="bg-[#0B192C] text-white rounded-lg p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#D9B44A]">
                <span>
                  {isAdmin
                    ? 'Admin Access Level'
                    : deskAgent
                      ? 'Live CA Agent Desk'
                      : 'Client Access Level'}
                </span>
                <span className="font-mono">{currentFY}</span>
              </div>
              <p className="font-display text-base font-bold text-white truncate">
                {deskAgent?.fullName || user.displayName || user.email}
              </p>
              <p className="text-[11px] text-slate-300 truncate">{user.email}</p>
            </div>

            <nav className="space-y-5">
              {navMenuGroups.map((group) => (
                <div key={group.heading} className="space-y-1.5">
                  <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {group.heading}
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(item.id);
                            if (
                              item.id === 'admin-desk' ||
                              item.id === 'desk-queries' ||
                              item.id === 'queries'
                            ) {
                              setSelectedThreadId(null);
                            }
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer text-left ${
                            isActive
                              ? 'bg-[#0B192C] text-white'
                              : 'text-slate-700 hover:bg-slate-100 hover:text-[#0B192C]'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                isActive ? 'text-[#D9B44A]' : 'text-slate-500'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {typeof item.count === 'number' && (
                            <span
                              className={`text-[11px] tabular-nums shrink-0 font-mono ${
                                isActive ? 'text-[#D9B44A]' : 'text-slate-500'
                              }`}
                            >
                              {item.count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>

            <div className="pt-4 border-t border-slate-200 space-y-2">
              <p className="px-1 text-[11px] text-slate-500">
                FY Window: <strong className="text-[#0B192C]">{getFinancialYearRangeLabel(currentFY)}</strong>
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleSwitchAccount()}
                  className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:text-[#0B192C] hover:border-[#C59B27] transition-colors cursor-pointer"
                >
                  Switch Google
                </button>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:text-[#0B192C] hover:border-slate-400 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          </aside>

          <div className="flex-1 min-w-0 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold tracking-wider text-[#9F7512]">
                  {isAdmin
                    ? 'CA Partner Admin Console'
                    : deskAgent
                      ? 'CA Desk Agent Workspace'
                      : 'Client Compliance Workspace'}
                </p>
                <h1 className="font-display text-2xl lg:text-3xl font-bold text-[#0B192C] tracking-tight mt-0.5">
                  {activeCommandMeta.title}
                </h1>
                <p className="text-xs text-slate-600 mt-1">{activeCommandMeta.subtitle}</p>
              </div>
            </div>

            {authError && (
              <div
                role="alert"
                className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-5 py-3.5 text-xs font-medium flex flex-wrap items-center justify-between gap-3"
              >
                <span>{authError}</span>
                <button
                  type="button"
                  onClick={() => setAuthError(null)}
                  className="underline font-semibold cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {isAdmin &&
              (activeTab === 'admin-home' ||
                activeTab === 'admin-agent-insights' ||
                activeTab === 'admin-closed-bin' ||
                activeTab === 'admin-bookings' ||
                activeTab === 'admin-docs' ||
                activeTab === 'admin-desk' ||
                activeTab === 'admin-agents') && (
                <AdminDashboardView
                  activeSection={activeTab}
                  smtpConfigured={smtpConfigured}
                  adminUsers={adminUsers}
                  adminBookings={adminBookings}
                  adminDocuments={adminDocuments}
                  adminThreads={adminThreads}
                  adminLeads={adminLeads}
                  deskAgents={deskAgents}
                  adminAccounts={adminAccounts}
                  rootAdminEmails={ADMIN_EMAILS}
                  adminNotifications={adminNotifications}
                  selectedThreadId={selectedThreadId}
                  threadMessages={threadMessages}
                  onNavigateSection={(sec) => {
                    setActiveTab(sec);
                    if (sec === 'admin-desk') setSelectedThreadId(null);
                  }}
                  onSelectThread={(id) => setSelectedThreadId(id)}
                  onReplyThread={(id, body) => sendThreadReplyInternal(id, body, 'partner')}
                  onUpdateThreadStatus={handleUpdateThreadStatus}
                  onAssignThreadAgent={handleAssignThreadAgent}
                  onUpdateBookingStatus={handleUpdateBookingStatus}
                  onAssignBookingAgent={handleAssignBookingAgent}
                  onUpdateDocument={handleAdminUpdateDocument}
                  onDeleteDocument={handleDeleteDocument}
                  onAssignLeadAgent={handleAssignLeadAgent}
                  onTransferLeadAgent={handleTransferLeadAgent}
                  onUpdateLeadStatus={handleUpdateLeadStatus}
                  onDeleteLead={handleDeleteLead}
                  onAddDeskAgent={handleAddDeskAgent}
                  onToggleDeskAgentActive={handleToggleDeskAgentActive}
                  onDeleteDeskAgent={handleDeleteDeskAgent}
                  onAddAdminAccount={handleAddAdminAccount}
                  onToggleAdminAccountActive={handleToggleAdminAccountActive}
                  onDeleteAdminAccount={handleDeleteAdminAccount}
                  onSendStaffResetEmail={handleSendStaffResetEmail}
                />
              )}

            {deskAgent &&
              !isAdmin &&
              (activeTab === 'desk-home' ||
                activeTab === 'desk-leads' ||
                activeTab === 'desk-queries' ||
                activeTab === 'desk-closed' ||
                activeTab === 'desk-bookings') && (
                <DeskAgentWorkspace
                  agent={deskAgent}
                  availableAgents={deskAgents}
                  activeSection={activeTab}
                  assignedLeads={deskLeads}
                  assignedThreads={deskThreads}
                  assignedBookings={deskBookings}
                  selectedThreadId={selectedThreadId}
                  threadMessages={threadMessages}
                  onSwitchSection={(sec) => setActiveTab(sec)}
                  onSelectThread={(id) => setSelectedThreadId(id)}
                  onUpdateLead={handleUpdateLeadStatus}
                  onTransferLead={handleTransferLeadAgent}
                  onReplyThread={(id, body) => sendThreadReplyInternal(id, body, 'partner')}
                  onUpdateThreadStatus={handleUpdateThreadStatus}
                  onTransferThread={(thread, targetEmail) =>
                    handleAssignThreadAgent(thread.id, targetEmail)
                  }
                  onUpdateBookingStatus={handleUpdateBookingStatus}
                  onTransferBooking={handleTransferBookingAgent}
                />
              )}

            {activeTab === 'client-home' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-[#0B192C] text-white border border-[#1D3557] rounded-xl p-5">
                    <p className="text-xs text-[#D9B44A]">Vault Documents</p>
                    <p className="font-display text-3xl font-bold tabular-nums mt-1">
                      {documents.length}
                    </p>
                    <p className="text-[11px] text-slate-300 mt-1 tabular-nums">
                      {documents.filter((d) => d.status === 'verified').length} verified by CA
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-slate-500">Consultations</p>
                    <p className="font-display text-3xl font-bold text-[#0B192C] tabular-nums mt-1">
                      {bookings.length}
                    </p>
                    <p className="text-[11px] text-[#9F7512] font-medium mt-1 tabular-nums">
                      {
                        bookings.filter((b) => b.status === 'pending' || b.status === 'confirmed')
                          .length
                      }{' '}
                      upcoming
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-slate-500">Live CA Support Threads</p>
                    <p className="font-display text-3xl font-bold text-[#0B192C] tabular-nums mt-1">
                      {clientThreads.length}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                      {clientThreads.filter((t) => t.status !== 'resolved').length} open queries
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-slate-500">Financial Year</p>
                    <p className="font-display text-2xl font-bold text-[#0B192C] tabular-nums mt-1">
                      {currentFY}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">Starts April 1</p>
                  </div>
                </div>

                <form
                  onSubmit={handleSaveProfile}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <div className="pb-2 border-b border-slate-200">
                    <h3 className="font-display text-lg font-bold text-[#0B192C]">
                      Entity &amp; Tax Jurisdiction Profile
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Keep your entity name, PAN/GSTIN, and jurisdiction updated for CA Partner reviews.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                    <div className="md:col-span-4">
                      <label
                        htmlFor="portal-company"
                        className="block text-xs font-semibold text-[#0B192C] mb-1"
                      >
                        Entity / Organization Name
                      </label>
                      <input
                        id="portal-company"
                        type="text"
                        maxLength={120}
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="e.g. State Infrastructure Corp / Enterprise"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0B192C]"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label
                        htmlFor="portal-pan"
                        className="block text-xs font-semibold text-[#0B192C] mb-1"
                      >
                        PAN / Primary GSTIN
                      </label>
                      <input
                        id="portal-pan"
                        type="text"
                        maxLength={20}
                        value={panOrGstin}
                        onChange={(e) => setPanOrGstin(e.target.value)}
                        placeholder="AAACA1234A"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono uppercase focus:outline-none focus:border-[#0B192C]"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label
                        htmlFor="portal-city"
                        className="block text-xs font-semibold text-[#0B192C] mb-1"
                      >
                        Jurisdiction / Country
                      </label>
                      <select
                        id="portal-city"
                        value={profileCity}
                        onChange={(e) => setProfileCity(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#0B192C]"
                      >
                        {PAN_INDIA_CITIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="md:col-span-2 flex flex-col items-stretch">
                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="px-4 py-2 rounded-lg bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#132642] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {savingProfile ? 'Saving...' : 'Save Entity'}
                      </button>
                      {profileNotice && (
                        <span className="text-[11px] text-emerald-700 mt-1 text-center">
                          {profileNotice}
                        </span>
                      )}
                    </div>
                  </div>
                </form>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <button
                    type="button"
                    onClick={() => setActiveTab('vault')}
                    className="bg-white border border-slate-200 hover:border-[#C59B27] rounded-xl p-5 text-left space-y-1.5 cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-[#9F7512]">Compliance Add-on</p>
                    <h4 className="font-display text-lg font-bold text-[#0B192C]">
                      Upload to Document Vault
                    </h4>
                    <p className="text-xs text-slate-600">
                      Submit ITR, GST, Form 16, or audit records with SHA-256 verification.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('bookings')}
                    className="bg-white border border-slate-200 hover:border-[#C59B27] rounded-xl p-5 text-left space-y-1.5 cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-[#9F7512]">Advisory Add-on</p>
                    <h4 className="font-display text-lg font-bold text-[#0B192C]">
                      Manage My Consultations
                    </h4>
                    <p className="text-xs text-slate-600">
                      Track partner confirmation status or reschedule pending appointment slots.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('queries')}
                    className="bg-white border border-slate-200 hover:border-[#C59B27] rounded-xl p-5 text-left space-y-1.5 cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-[#9F7512]">Live CA Desk Add-on</p>
                    <h4 className="font-display text-lg font-bold text-[#0B192C]">
                      Ask a Live CA Agent
                    </h4>
                    <p className="text-xs text-slate-600">
                      Start a live query thread directly with our CA Desk Agents &amp; Partners.
                    </p>
                  </button>
                </div>
              </div>
            )}

          {activeTab === 'vault' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <form
                onSubmit={handleUploadDocument}
                className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <div>
                  <h3 className="font-display text-xl font-bold text-[#0B192C]">
                    Share New Compliance Document
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    SHA-256 checksum verified locally in browser prior to vault registration.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="doc-file"
                    className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                  >
                    Select File (PDF, XLSX, CSV, ZIP — max 50 MB)
                  </label>
                  <input
                    ref={fileInputRef}
                    id="doc-file"
                    type="file"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setSelectedFile(file);
                      if (file && !docTitle) {
                        setDocTitle(file.name.replace(/\.[^/.]+$/, '').slice(0, 120));
                      }
                    }}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border file:border-slate-300 file:text-xs file:font-semibold file:bg-slate-50 file:text-[#0B192C] hover:file:bg-slate-100 cursor-pointer"
                  />
                </div>

                <div>
                  <label
                    htmlFor="doc-title"
                    className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                  >
                    Document Title
                  </label>
                  <input
                    id="doc-title"
                    type="text"
                    required
                    maxLength={120}
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder="e.g. GSTR-2B Reconciliation Q3"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0B192C]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="doc-category"
                      className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                    >
                      Category
                    </label>
                    <select
                      id="doc-category"
                      value={docCategory}
                      onChange={(e) => setDocCategory(e.target.value as DocumentCategory)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#0B192C]"
                    >
                      {DOCUMENT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="doc-ay"
                      className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                    >
                      Assessment Year
                    </label>
                    <select
                      id="doc-ay"
                      value={docYear}
                      onChange={(e) => setDocYear(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white tabular-nums focus:outline-none focus:border-[#0B192C]"
                    >
                      {ASSESSMENT_YEARS.map((ay) => (
                        <option key={ay} value={ay}>
                          {ay}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="doc-notes"
                    className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                  >
                    Instructions for CA Partner (Optional)
                  </label>
                  <textarea
                    id="doc-notes"
                    rows={2}
                    maxLength={1000}
                    value={docNotes}
                    onChange={(e) => setDocNotes(e.target.value)}
                    placeholder="Mention any discrepancies, due dates, or signatory questions..."
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0B192C]"
                  />
                </div>

                {uploadError && (
                  <p role="alert" className="text-xs font-medium text-red-700">
                    {uploadError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={uploadingDoc}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B192C] text-white text-sm font-semibold hover:bg-[#132642] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-[#D9B44A]" />
                  {uploadingDoc ? 'Computing SHA-256 & Uploading...' : 'Register Secure Document'}
                </button>
              </form>

              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                  <div>
                    <h3 className="font-display text-xl font-bold text-[#0B192C]">
                      Shared Vault Records
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {filteredDocuments.length} matching records
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Filter by category"
                      value={categoryFilter}
                      onChange={(e) =>
                        setCategoryFilter(e.target.value as 'All' | DocumentCategory)
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                    >
                      <option value="All">All Categories</option>
                      {DOCUMENT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Filter by Assessment Year"
                      value={yearFilter}
                      onChange={(e) => setYearFilter(e.target.value)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white tabular-nums"
                    >
                      <option value="All">All Years</option>
                      {ASSESSMENT_YEARS.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {loadingPortal ? (
                  <p className="text-sm text-slate-500 py-8 text-center">
                    Synchronizing vault records...
                  </p>
                ) : filteredDocuments.length === 0 ? (
                  <div className="py-10 text-center space-y-2">
                    <FileText className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="text-sm font-medium text-[#0B192C]">
                      No documents registered in this filter yet
                    </p>
                    <p className="text-xs text-slate-500">
                      Use the left form to register an ITR, GST return, Form 16, or audit trial
                      balance.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {filteredDocuments.map((docItem) => (
                      <div key={docItem.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-xs text-slate-500">
                              {docItem.category} · {docItem.assessmentYear} ·{' '}
                              <span className="tabular-nums">
                                {formatFileSize(docItem.fileSizeBytes)}
                              </span>
                            </p>
                            <h4 className="font-display text-base font-bold text-[#0B192C] mt-0.5">
                              {docItem.title}
                            </h4>
                            <p className="text-xs text-slate-500 font-mono mt-0.5 break-all">
                              {docItem.fileName} · SHA-256: {docItem.checksumSha256.slice(0, 16)}…
                            </p>
                          </div>

                          <div className="flex items-center gap-3">
                            {renderDocumentStatus(docItem.status)}
                            {localBlobUrls[docItem.id] && (
                              <a
                                href={localBlobUrls[docItem.id]}
                                download={docItem.fileName}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B192C] hover:text-[#9F7512]"
                              >
                                <Download className="w-3.5 h-3.5" />
                                Download
                              </a>
                            )}
                            {docItem.status === 'submitted' && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteDocument(docItem)}
                                aria-label={`Remove ${docItem.title}`}
                                className="text-slate-400 hover:text-red-700 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        {docItem.clientNotes && (
                          <p className="text-xs text-slate-600">
                            <span className="font-semibold text-slate-800">Client Note:</span>{' '}
                            {docItem.clientNotes}
                          </p>
                        )}
                        {docItem.partnerRemarks && (
                          <p className="text-xs text-[#0B192C] bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                            <span className="font-semibold text-[#9F7512]">CA Partner Remark:</span>{' '}
                            {docItem.partnerRemarks}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'bookings' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="font-display text-xl font-bold text-[#0B192C] mb-4">
                My Consultation Forms &amp; Appointments
              </h3>

              {bookings.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <CalendarCheck className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-sm text-slate-500">
                    You have no consultations booked yet. Visit Book Consultation to reserve a
                    slot.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {bookings.map((bk) => (
                    <div key={bk.id} className="py-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <p className="text-xs text-slate-500 font-mono tabular-nums">
                            {bk.preferredDate} · {bk.preferredSlot} · {bk.city} · Ref {bk.id}
                          </p>
                          <h4 className="font-display text-lg font-bold text-[#0B192C] mt-0.5">
                            {bk.serviceType}
                          </h4>
                          {bk.notes && (
                            <p className="text-xs text-slate-600 mt-1 max-w-2xl">{bk.notes}</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          {renderBookingStatus(bk.status)}
                          {bk.status === 'pending' && editingBookingId !== bk.id && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingBookingId(bk.id);
                                setEditDate(bk.preferredDate);
                                setEditSlot(bk.preferredSlot);
                                setEditNotes(bk.notes);
                              }}
                              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-[#0B192C] hover:border-[#C59B27] cursor-pointer"
                            >
                              Reschedule
                            </button>
                          )}
                          {(bk.status === 'pending' || bk.status === 'confirmed') && (
                            <button
                              type="button"
                              onClick={() => void handleCancelBooking(bk.id)}
                              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:border-red-400 hover:text-red-700 transition-colors cursor-pointer"
                            >
                              Cancel Slot
                            </button>
                          )}
                        </div>
                      </div>

                      {editingBookingId === bk.id && (
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                          <div className="sm:col-span-3">
                            <label className="block text-[11px] font-semibold text-[#0B192C] mb-1">
                              New Date
                            </label>
                            <input
                              type="date"
                              value={editDate}
                              onChange={(e) => setEditDate(e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded border border-slate-300 text-xs bg-white"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="block text-[11px] font-semibold text-[#0B192C] mb-1">
                              New Time Slot
                            </label>
                            <select
                              value={editSlot}
                              onChange={(e) => setEditSlot(e.target.value as ConsultationSlot)}
                              className="w-full px-2.5 py-1.5 rounded border border-slate-300 text-xs bg-white"
                            >
                              {CONSULTATION_SLOTS.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="sm:col-span-4">
                            <label className="block text-[11px] font-semibold text-[#0B192C] mb-1">
                              Updated Brief
                            </label>
                            <input
                              type="text"
                              maxLength={1000}
                              value={editNotes}
                              onChange={(e) => setEditNotes(e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded border border-slate-300 text-xs bg-white"
                            />
                          </div>
                          <div className="sm:col-span-2 flex gap-2">
                            <button
                              type="button"
                              onClick={() => void handleSaveBookingReschedule(bk.id)}
                              className="flex-1 px-3 py-1.5 rounded bg-[#0B192C] text-white text-xs font-semibold cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingBookingId(null)}
                              className="px-2.5 py-1.5 rounded border border-slate-300 text-xs text-slate-600 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'queries' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <h3 className="font-display text-lg font-bold text-[#0B192C] pb-3 border-b border-slate-200">
                  My Live Support Queries
                </h3>

                <form
                  onSubmit={handleCreatePortalThread}
                  noValidate
                  className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2.5"
                >
                  <p className="text-xs font-bold text-[#0B192C]">
                    Contact Details &amp; New Live CA Desk Query
                  </p>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={queryContactName}
                    onChange={(e) => setQueryContactName(e.target.value)}
                    placeholder="Full Name *"
                    className="w-full px-3 py-2 rounded border border-slate-300 bg-white text-xs"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="tel"
                      required
                      maxLength={20}
                      value={queryContactPhone}
                      onChange={(e) => setQueryContactPhone(e.target.value)}
                      placeholder="Phone / WhatsApp *"
                      className="w-full px-3 py-2 rounded border border-slate-300 bg-white text-xs tabular-nums"
                    />
                    <input
                      type="email"
                      required
                      maxLength={120}
                      value={queryContactEmail}
                      onChange={(e) => setQueryContactEmail(e.target.value)}
                      placeholder="Email Address *"
                      className="w-full px-3 py-2 rounded border border-slate-300 bg-white text-xs"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={newQuerySubject}
                    onChange={(e) => setNewQuerySubject(e.target.value)}
                    placeholder="Subject (e.g. GST Notice DRC-01 / UAE Tax) *"
                    className="w-full px-3 py-2 rounded border border-slate-300 bg-white text-xs"
                  />
                  <select
                    value={newQueryUrgency}
                    onChange={(e) => setNewQueryUrgency(e.target.value as ThreadUrgency)}
                    className="w-full px-3 py-2 rounded border border-slate-300 bg-white text-xs"
                  >
                    <option value="Standard Query">Standard Query</option>
                    <option value="Urgent Scrutiny / Notice">Urgent Scrutiny / Notice</option>
                    <option value="Deadline Today">Deadline Today</option>
                  </select>
                  <textarea
                    rows={2}
                    required
                    maxLength={1500}
                    value={newQueryBody}
                    onChange={(e) => setNewQueryBody(e.target.value)}
                    placeholder="Write your query for the Live CA Desk *"
                    className="w-full px-3 py-2 rounded border border-slate-300 bg-white text-xs"
                  />
                  {newQueryError && (
                    <p role="alert" className="text-[11px] font-medium text-red-700">
                      {newQueryError}
                    </p>
                  )}
                  <button
                    type="submit"
                    className="w-full px-4 py-2 rounded bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#132642] cursor-pointer"
                  >
                    Submit Query to Live CA Desk
                  </button>
                </form>

                {clientThreads.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    No support threads yet.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[380px] overflow-y-auto">
                    {clientThreads.map((thread) => (
                      <button
                        key={thread.id}
                        type="button"
                        onClick={() => setSelectedThreadId(thread.id)}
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
                        <p className="text-[11px] opacity-80 truncate mt-1">
                          {thread.assignedAgentName
                            ? `Assigned Agent: ${thread.assignedAgentName} · `
                            : ''}
                          {thread.lastMessagePreview}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col min-h-[460px]">
                {!activeClientThread ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
                    <Headset className="w-9 h-9 text-slate-300 mb-3" />
                    <p className="font-display text-lg font-bold text-[#0B192C]">
                      Select a Conversation Thread
                    </p>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm">
                      Choose a ticket from the left list to track CA Partner or Desk Agent replies in
                      real time.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-4 pb-4 mb-4 border-b border-slate-200">
                      <div>
                        <p className="text-xs text-[#9F7512] font-semibold">
                          {activeClientThread.urgency} · {activeClientThread.status}
                          {activeClientThread.assignedAgentName
                            ? ` · Agent: ${activeClientThread.assignedAgentName}`
                            : ''}
                        </p>
                        <h4 className="font-display text-xl font-bold text-[#0B192C] mt-0.5">
                          {activeClientThread.subject}
                        </h4>
                      </div>

                      <a
                        href={buildWhatsAppUrl(
                          `Hello ${FIRM_NAME}, regarding my query "${activeClientThread.subject}" (${activeClientThread.urgency}).`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-[#0B192C] hover:border-[#C59B27]"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-[#9F7512]" />
                        WhatsApp
                      </a>
                    </div>

                    <div className="flex-1 overflow-y-auto space-y-3 mb-4 max-h-[300px] pr-1">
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

                    {activeClientThread.status !== 'resolved' && (
                      <form
                        onSubmit={handleSendPortalReply}
                        className="pt-3 border-t border-slate-200 flex items-center gap-2"
                      >
                        <input
                          type="text"
                          maxLength={1500}
                          value={portalReplyText}
                          onChange={(e) => setPortalReplyText(e.target.value)}
                          placeholder="Reply to CA desk..."
                          className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0B192C]"
                        />
                        <button
                          type="submit"
                          disabled={sendingPortalReply || !portalReplyText.trim()}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#132642] disabled:opacity-50 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Send
                        </button>
                      </form>
                    )}
                  </>
                )}
              </div>
            </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
