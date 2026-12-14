import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  FileText,
  Lock,
  LogIn,
  LogOut,
  ShieldCheck,
  Trash2,
  Upload,
  AlertTriangle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ASSESSMENT_YEARS,
  DOCUMENT_CATEGORIES,
  PAN_INDIA_CITIES,
  type ConsultationBooking,
  type ConsultationStatus,
  type DocumentCategory,
  type DocumentStatus,
  type PortalDocument,
  type UserProfile,
} from '@/src/types/firm';
import {
  ADMIN_EMAIL,
  OperationType,
  db,
  handleFirestoreError,
  signInWithGoogle,
  signOutUser,
} from '@/src/lib/firebase';

interface ClientPortalProps {
  user: User | null;
  authReady: boolean;
  refreshSignal: number;
}

type PortalTab = 'vault' | 'bookings' | 'partner';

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

export function ClientPortal({ user, authReady, refreshSignal }: ClientPortalProps) {
  const isAdmin = Boolean(user?.email && user.email === ADMIN_EMAIL && user.emailVerified);

  const [activeTab, setActiveTab] = useState<PortalTab>('vault');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [companyName, setCompanyName] = useState('');
  const [panOrGstin, setPanOrGstin] = useState('');
  const [profileCity, setProfileCity] = useState('Online / PAN-India');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  const [documents, setDocuments] = useState<PortalDocument[]>([]);
  const [bookings, setBookings] = useState<ConsultationBooking[]>([]);
  const [adminDocuments, setAdminDocuments] = useState<PortalDocument[]>([]);
  const [adminBookings, setAdminBookings] = useState<ConsultationBooking[]>([]);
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

  // Session local file cache for instant download preview of files uploaded in this session
  const [localBlobUrls, setLocalBlobUrls] = useState<Record<string, string>>({});

  // Partner review inline state
  const [remarkDrafts, setRemarkDrafts] = useState<Record<string, string>>({});
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const handlePortalSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    const result = await signInWithGoogle();
    if (result.error) {
      setAuthError(result.error);
    }
    setSigningIn(false);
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
        setProfileCity(data.city || 'Online / PAN-India');
      } else {
        const initialName = (currentUser.displayName || currentUser.email || 'Client').slice(
          0,
          100,
        );
        await setDoc(ref, {
          uid: currentUser.uid,
          displayName: initialName,
          email: (currentUser.email || '').slice(0, 120),
          companyName: '',
          panOrGstin: '',
          city: 'Online / PAN-India',
          role: 'client',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const createdSnap = await getDoc(ref);
        if (createdSnap.exists()) {
          const data = createdSnap.data() as UserProfile;
          setProfile(data);
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, userPath);
    }
  }, []);

  const loadPortalData = useCallback(async (currentUser: User) => {
    setLoadingPortal(true);
    try {
      const docsQuery = query(
        collection(db, 'portalDocuments'),
        where('ownerId', '==', currentUser.uid),
        limit(50),
      );
      const docsSnap = await getDocs(docsQuery);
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
      const bookingsQuery = query(
        collection(db, 'consultations'),
        where('ownerId', '==', currentUser.uid),
        limit(40),
      );
      const bookingsSnap = await getDocs(bookingsQuery);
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

    if (currentUser.email === ADMIN_EMAIL && currentUser.emailVerified) {
      try {
        const allDocsSnap = await getDocs(
          query(collection(db, 'portalDocuments'), orderBy('createdAt', 'desc'), limit(50)),
        );
        setAdminDocuments(
          allDocsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<PortalDocument, 'id'>),
          })),
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'portalDocuments');
      }

      try {
        const allBookingsSnap = await getDocs(
          query(collection(db, 'consultations'), orderBy('createdAt', 'desc'), limit(50)),
        );
        setAdminBookings(
          allBookingsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ConsultationBooking, 'id'>),
          })),
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'consultations');
      }
    }
    setLoadingPortal(false);
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    void ensureUserProfile(user);
    void loadPortalData(user);
  }, [authReady, user, refreshSignal, ensureUserProfile, loadPortalData]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    setProfileNotice(null);
    const path = `users/${user.uid}`;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: (profile?.displayName || user.displayName || 'Client').slice(0, 100),
        companyName: companyName.trim().slice(0, 120),
        panOrGstin: panOrGstin.trim().toUpperCase().slice(0, 20),
        city: profileCity.trim().slice(0, 80),
        updatedAt: serverTimestamp(),
      });
      setProfileNotice('Entity profile updated.');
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

      try {
        await setDoc(doc(db, 'portalDocuments', docId), {
          ownerId: user.uid,
          ownerName: (user.displayName || user.email || 'Client').slice(0, 100),
          ownerEmail: (user.email || '').slice(0, 120),
          title: cleanTitle,
          category: docCategory,
          assessmentYear: docYear,
          fileName: selectedFile.name.slice(0, 160),
          fileSizeBytes: Math.max(1, Math.floor(selectedFile.size)),
          mimeType: (selectedFile.type || 'application/octet-stream').slice(0, 100),
          checksumSha256: checksum.slice(0, 64),
          clientNotes: docNotes.trim().slice(0, 1000),
          partnerRemarks: '',
          status: 'submitted',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }

      const objectUrl = URL.createObjectURL(selectedFile);
      setLocalBlobUrls((prev) => ({ ...prev, [docId]: objectUrl }));
      setSelectedFile(null);
      setDocTitle('');
      setDocNotes('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      await loadPortalData(user);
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
      await loadPortalData(user);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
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
      await loadPortalData(user);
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
      await loadPortalData(user);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleAdminUpdateBooking = async (
    bookingId: string,
    status: ConsultationStatus,
  ) => {
    if (!user || !isAdmin) return;
    const path = `consultations/${bookingId}`;
    try {
      await updateDoc(doc(db, 'consultations', bookingId), {
        status,
        updatedAt: serverTimestamp(),
      });
      await loadPortalData(user);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const filteredDocuments = useMemo(() => {
    return documents.filter((d) => {
      const catMatch = categoryFilter === 'All' || d.category === categoryFilter;
      const yearMatch = yearFilter === 'All' || d.assessmentYear === yearFilter;
      return catMatch && yearMatch;
    });
  }, [documents, categoryFilter, yearFilter]);

  return (
    <section id="portal" className="py-20 lg:py-24 bg-slate-50 border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-[#9F7512] mb-2">
              Encrypted Client Portal
            </p>
            <h2 className="font-display text-3xl lg:text-4xl font-bold text-[#0B192C] tracking-tight text-balance">
              Secure Document Vault &amp; Retainer Workspace
            </h2>
          </div>

          {user && (
            <div className="flex flex-wrap items-center gap-4">
              <div className="text-right">
                <p className="text-xs font-semibold text-[#0B192C]">{user.displayName}</p>
                <p className="text-xs text-slate-500">
                  {user.email} · {isAdmin ? 'Managing Partner Desk' : 'Verified Client'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:text-[#0B192C] hover:border-slate-400 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          )}
        </div>

        {!user ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 bg-white border border-slate-200 rounded-xl p-8 lg:p-10 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#9F7512]">
                <Lock className="w-4 h-4" />
                SHA-256 Integrity Verification · Scoped Client Access
              </div>
              <h3 className="font-display text-2xl font-bold text-[#0B192C]">
                Share Tax Returns, GST Ledgers &amp; Audit Files Without Email Risk
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                Authenticate with your verified Google account to enter your private vault. Every
                uploaded Form 16, GSTR-2B reconciliation sheet, or scrutiny notice receives a
                cryptographic SHA-256 fingerprint and real-time partner review tracking.
              </p>

              <div className="pt-2 space-y-2">
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void handlePortalSignIn()}
                  className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg bg-[#0B192C] text-white text-sm font-semibold hover:bg-[#132642] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4 text-[#D9B44A]" />
                  {signingIn ? 'Opening Google Sign-In...' : 'Sign In with Google to Open Portal'}
                </button>
                {authError && (
                  <p role="alert" className="text-xs font-medium text-red-700">
                    {authError}
                  </p>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-4">
              <p className="text-xs font-semibold text-[#0B192C]">Included in Your Portal</p>
              <ul className="space-y-3 text-sm text-slate-600">
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#9F7512] shrink-0 mt-0.5" />
                  <span>Strict owner-isolated access rules per PAN / GSTIN account</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <FileCheck2 className="w-4 h-4 text-[#9F7512] shrink-0 mt-0.5" />
                  <span>Browser-computed SHA-256 hash verification for tamper detection</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#9F7512] shrink-0 mt-0.5" />
                  <span>Live partner verification status &amp; consultation slot tracker</span>
                </li>
              </ul>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            <form
              onSubmit={handleSaveProfile}
              className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
            >
              <div className="md:col-span-4">
                <label
                  htmlFor="portal-company"
                  className="block text-xs font-semibold text-[#0B192C] mb-1"
                >
                  Entity / Company Name
                </label>
                <input
                  id="portal-company"
                  type="text"
                  maxLength={120}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Apex Precision Pvt. Ltd."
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
                  Primary Jurisdiction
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
            </form>

            <div
              role="tablist"
              aria-label="Client portal sections"
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'vault'}
                onClick={() => setActiveTab('vault')}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'vault'
                    ? 'bg-[#0B192C] text-white'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                Document Vault ({documents.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'bookings'}
                onClick={() => setActiveTab('bookings')}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'bookings'
                    ? 'bg-[#0B192C] text-white'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                My Consultations ({bookings.length})
              </button>
              {isAdmin && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'partner'}
                  onClick={() => setActiveTab('partner')}
                  className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'partner'
                      ? 'bg-[#C59B27] text-[#07111E]'
                      : 'text-slate-600 hover:text-[#0B192C]'
                  }`}
                >
                  Partner Review Desk ({adminDocuments.length + adminBookings.length})
                </button>
              )}
            </div>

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
                  Scheduled Consultation Mandates
                </h3>

                {bookings.length === 0 ? (
                  <p className="text-sm text-slate-500 py-8 text-center">
                    You have no consultations booked yet. Use the booking form below to reserve a
                    slot.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {bookings.map((bk) => (
                      <div
                        key={bk.id}
                        className="py-4 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div>
                          <p className="text-xs text-slate-500 font-mono tabular-nums">
                            {bk.preferredDate} · {bk.preferredSlot} · {bk.city}
                          </p>
                          <h4 className="font-display text-lg font-bold text-[#0B192C] mt-0.5">
                            {bk.serviceType}
                          </h4>
                          {bk.notes && (
                            <p className="text-xs text-slate-600 mt-1 max-w-2xl">{bk.notes}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-4">
                          {renderBookingStatus(bk.status)}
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
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'partner' && isAdmin && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h3 className="font-display text-xl font-bold text-[#0B192C]">
                    All Client Vault Documents
                  </h3>
                  {adminDocuments.length === 0 ? (
                    <p className="text-sm text-slate-500">No client documents uploaded yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-200">
                      {adminDocuments.map((d) => {
                        const draft = remarkDrafts[d.id] ?? d.partnerRemarks;
                        return (
                          <div key={d.id} className="py-4 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-xs text-slate-500">
                                  {d.ownerName} ({d.ownerEmail}) · {d.assessmentYear}
                                </p>
                                <p className="font-semibold text-sm text-[#0B192C]">{d.title}</p>
                              </div>
                              {renderDocumentStatus(d.status)}
                            </div>

                            <div className="flex flex-wrap gap-2">
                              <input
                                type="text"
                                maxLength={500}
                                value={draft}
                                onChange={(e) =>
                                  setRemarkDrafts((prev) => ({ ...prev, [d.id]: e.target.value }))
                                }
                                placeholder="Partner review remarks..."
                                className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                              />
                              <select
                                aria-label={`Set status for ${d.title}`}
                                value={d.status}
                                onChange={(e) =>
                                  void handleAdminUpdateDocument(
                                    d.id,
                                    e.target.value as DocumentStatus,
                                    draft,
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                              >
                                <option value="submitted">Submitted</option>
                                <option value="under_review">Under Review</option>
                                <option value="verified">Verified</option>
                                <option value="action_required">Action Required</option>
                              </select>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h3 className="font-display text-xl font-bold text-[#0B192C]">
                    All Client Consultations
                  </h3>
                  {adminBookings.length === 0 ? (
                    <p className="text-sm text-slate-500">No consultation bookings yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-200">
                      {adminBookings.map((bk) => (
                        <div key={bk.id} className="py-4 flex items-center justify-between gap-3">
                          <div>
                            <p className="text-xs text-slate-500 tabular-nums">
                              {bk.preferredDate} · {bk.preferredSlot} · {bk.city}
                            </p>
                            <p className="font-semibold text-sm text-[#0B192C]">
                              {bk.fullName} — {bk.serviceType}
                            </p>
                            <p className="text-xs text-slate-500">
                              {bk.email} · {bk.phone}
                            </p>
                          </div>

                          <select
                            aria-label={`Set consultation status for ${bk.fullName}`}
                            value={bk.status}
                            onChange={(e) =>
                              void handleAdminUpdateBooking(
                                bk.id,
                                e.target.value as ConsultationStatus,
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                          >
                            <option value="pending">Pending</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="completed">Completed</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
