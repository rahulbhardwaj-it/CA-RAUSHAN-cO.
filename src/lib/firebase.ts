import { deleteApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  applyActionCode,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  getAuth,
  inMemoryPersistence,
  initializeAuth,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  verifyPasswordResetCode,
  type User,
} from 'firebase/auth';
import { doc, getDoc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { DeskAgent } from '@/src/types/firm';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
auth.useDeviceLanguage();
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const AUTH_SENDER_NAME = 'CA Counsultancy firm';
export const ADMIN_EMAIL = 'Imcaraushanofficial@zohomail.in';
export const ADMIN_EMAILS = [
  'imcaraushanofficial@zohomail.in',
  'imcaraushanofficial@gmail.com',
  'rahul.bhardwaj.it@gmail.com',
];

export function isAdminUser(user: User | null | undefined): boolean {
  if (!user || !user.emailVerified) return false;
  const candidateEmails = [
    user.email,
    ...(user.providerData?.map((provider) => provider.email) ?? []),
  ].filter((email): email is string => Boolean(email));
  return candidateEmails.some((email) =>
    ADMIN_EMAILS.includes(email.trim().toLowerCase()),
  );
}

export async function checkAdminAccess(user: User | null | undefined): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (isAdminUser(user)) return true;

  try {
    const uidSnap = await getDoc(doc(db, 'admins', user.uid));
    if (uidSnap.exists()) {
      const data = uidSnap.data() as { active?: boolean };
      if (data.active !== false) return true;
    }
  } catch {
    // Ignore permission miss and check email key
  }

  const emailId = (user.email || '').trim().toLowerCase();
  if (!emailId) return false;
  try {
    const emailSnap = await getDoc(doc(db, 'admins', emailId));
    if (emailSnap.exists()) {
      const data = emailSnap.data() as { active?: boolean };
      return data.active === true;
    }
  } catch {
    return false;
  }
  return false;
}

export async function fetchDeskAgentProfile(
  user: User | null | undefined,
): Promise<DeskAgent | null> {
  if (!user || !user.emailVerified || !user.email) return null;
  const emailId = user.email.trim().toLowerCase();
  if (!emailId) return null;
  try {
    const snap = await getDoc(doc(db, 'deskAgents', emailId));
    if (!snap.exists()) return null;
    const data = snap.data() as Omit<DeskAgent, 'id'>;
    if (!data.active) return null;
    return {
      id: snap.id,
      ...data,
    };
  } catch {
    return null;
  }
}

export function generateStrongTempPassword(length = 12): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#$%&*!';
  const all = upper + lower + digits + symbols;
  const randomBytes = new Uint32Array(Math.max(10, length));
  window.crypto.getRandomValues(randomBytes);

  const chars = [
    upper[randomBytes[0] % upper.length],
    lower[randomBytes[1] % lower.length],
    digits[randomBytes[2] % digits.length],
    symbols[randomBytes[3] % symbols.length],
  ];
  for (let i = 4; i < randomBytes.length; i += 1) {
    chars.push(all[randomBytes[i] % all.length]);
  }
  return chars.join('');
}

export interface StaffProvisionResult {
  email: string;
  password: string;
  createdAuthAccount: boolean;
  alreadyExisted: boolean;
  verificationSent: boolean;
  error: string | null;
}

export async function provisionStaffLoginAccount(
  email: string,
  fullName: string,
  customPassword?: string,
): Promise<StaffProvisionResult> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = fullName.trim().slice(0, 100);
  const tempPassword =
    customPassword && customPassword.trim().length >= 8
      ? customPassword.trim()
      : generateStrongTempPassword(12);

  const existingSecondary = getApps().find((a) => a.name === 'staff-provisioner');
  const secondaryApp =
    existingSecondary || initializeApp(firebaseConfig, 'staff-provisioner');
  const secondaryAuth = existingSecondary
    ? getAuth(secondaryApp)
    : initializeAuth(secondaryApp, { persistence: inMemoryPersistence });

  try {
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      cleanEmail,
      tempPassword,
    );
    if (cleanName) {
      await updateProfile(cred.user, { displayName: cleanName });
    }
    let verificationSent = false;
    try {
      await sendEmailVerification(cred.user);
      verificationSent = true;
    } catch {
      verificationSent = false;
    }
    await signOut(secondaryAuth);
    return {
      email: cleanEmail,
      password: tempPassword,
      createdAuthAccount: true,
      alreadyExisted: false,
      verificationSent,
      error: null,
    };
  } catch (err) {
    const code = getAuthErrorCode(err);
    if (code === 'auth/email-already-in-use') {
      return {
        email: cleanEmail,
        password: '(Existing Account Password)',
        createdAuthAccount: false,
        alreadyExisted: true,
        verificationSent: false,
        error: null,
      };
    }
    return {
      email: cleanEmail,
      password: '',
      createdAuthAccount: false,
      alreadyExisted: false,
      verificationSent: false,
      error: mapAuthError(err, 'Unable to generate login credentials.'),
    };
  } finally {
    try {
      await deleteApp(secondaryApp);
    } catch {
      // Ignore secondary app cleanup errors
    }
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export interface AuthAttemptResult {
  user: User | null;
  error: string | null;
  verificationSent?: boolean;
}

function getAuthErrorCode(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err
    ? String((err as { code?: unknown }).code)
    : '';
}

function mapAuthError(err: unknown, fallback: string): string {
  const code = getAuthErrorCode(err);

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in window was closed before completing. Please try again or use Email & Password below.';
    case 'auth/popup-blocked':
      return 'Browser pop-up was blocked. Please allow pop-ups for this site or use Email & Password.';
    case 'auth/network-request-failed':
      return 'Network error while connecting to authentication service. Please check your connection.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password).';
    case 'auth/email-already-in-use':
      return 'An account already exists for this email. Switch to Sign In or use Forgot Password.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please verify your details or create an account.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/expired-action-code':
    case 'auth/invalid-action-code':
      return 'This link is expired or was already used (often due to inbox security scanners). Click "Check Verification Status" or request one fresh link.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    default:
      return err instanceof Error ? err.message : fallback;
  }
}

async function sendSafeEmailVerification(user: User): Promise<void> {
  await sendEmailVerification(user);
}

export async function signInWithGoogle(): Promise<AuthAttemptResult> {
  try {
    const credential = await signInWithPopup(auth, googleProvider);
    return { user: credential.user, error: null };
  } catch (err) {
    return {
      user: null,
      error: mapAuthError(err, 'Unable to complete Google sign-in.'),
    };
  }
}

export async function signInWithEmailPassword(
  email: string,
  password: string,
): Promise<AuthAttemptResult> {
  try {
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    return { user: credential.user, error: null };
  } catch (err) {
    return {
      user: null,
      error: mapAuthError(err, 'Unable to sign in with email and password.'),
    };
  }
}

export async function registerWithEmailPassword(
  fullName: string,
  email: string,
  password: string,
): Promise<AuthAttemptResult> {
  try {
    const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const cleanName = fullName.trim().slice(0, 100);
    if (cleanName) {
      await updateProfile(credential.user, { displayName: cleanName });
    }
    let verificationSent = false;
    try {
      await sendSafeEmailVerification(credential.user);
      verificationSent = true;
    } catch {
      verificationSent = false;
    }
    return { user: credential.user, error: null, verificationSent };
  } catch (err) {
    return {
      user: null,
      error: mapAuthError(err, 'Unable to create account with email and password.'),
    };
  }
}

export async function sendPasswordReset(email: string): Promise<{ error: string | null }> {
  try {
    await sendPasswordResetEmail(auth, email.trim());
    return { error: null };
  } catch (err) {
    return {
      error: mapAuthError(err, 'Unable to send password reset email.'),
    };
  }
}

export async function resendVerificationEmail(): Promise<{ error: string | null }> {
  if (!auth.currentUser) {
    return { error: 'No active signed-in user to verify.' };
  }
  try {
    await sendSafeEmailVerification(auth.currentUser);
    return { error: null };
  } catch (err) {
    return {
      error: mapAuthError(err, 'Unable to resend verification email right now.'),
    };
  }
}

export async function reloadCurrentUser(): Promise<User | null> {
  if (!auth.currentUser) return null;
  await auth.currentUser.reload();
  await auth.currentUser.getIdToken(true);
  return auth.currentUser;
}

export async function completeEmailVerificationCode(
  oobCode: string,
): Promise<{ verified: boolean; error: string | null }> {
  try {
    await applyActionCode(auth, oobCode);
    if (auth.currentUser) {
      await reloadCurrentUser();
    }
    return { verified: true, error: null };
  } catch (err) {
    // If an email scanner already consumed the link, check if the account is now verified
    if (auth.currentUser) {
      try {
        const refreshed = await reloadCurrentUser();
        if (refreshed?.emailVerified) {
          return { verified: true, error: null };
        }
      } catch {
        // Ignore reload error and surface original action code error
      }
    }
    return {
      verified: false,
      error: mapAuthError(err, 'Unable to verify email from this link.'),
    };
  }
}

export async function completePasswordResetCode(
  oobCode: string,
  newPassword: string,
): Promise<{ error: string | null }> {
  try {
    await verifyPasswordResetCode(auth, oobCode);
    await confirmPasswordReset(auth, oobCode, newPassword);
    return { error: null };
  } catch (err) {
    return {
      error: mapAuthError(err, 'Unable to reset password from this link.'),
    };
  }
}

export async function signOutUser() {
  return signOut(auth);
}
