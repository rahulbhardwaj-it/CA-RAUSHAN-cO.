import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  FIRM_EMAIL,
  FIRM_NAME,
  FIRM_PHONE_DISPLAY,
  buildWhatsAppUrl,
} from '@/src/data/firmData';
import {
  checkAdminAccess,
  completeEmailVerificationCode,
  completePasswordResetCode,
  fetchDeskAgentProfile,
  isAdminUser,
  registerWithEmailPassword,
  reloadCurrentUser,
  resendVerificationEmail,
  sendPasswordReset,
  signInWithEmailPassword,
  signInWithGoogle,
  signOutUser,
} from '@/src/lib/firebase';
import { dispatchAdminNotification } from '@/src/lib/notifications';
import { CaEmblem } from '@/src/components/CaEmblem';

export type LoginRoleMode = 'client' | 'desk' | 'admin';
type EmailAuthMode = 'signin' | 'register' | 'reset';

interface LoginPageProps {
  user: User | null;
  initialRole?: LoginRoleMode;
  onBackHome: () => void;
  onContinueToPortal: (role: LoginRoleMode) => void;
  onVerificationConfirmed?: () => void;
}

export function LoginPage({
  user,
  initialRole = 'client',
  onBackHome,
  onContinueToPortal,
  onVerificationConfirmed,
}: LoginPageProps) {
  const [roleMode, setRoleMode] = useState<LoginRoleMode>(initialRole);
  const [emailMode, setEmailMode] = useState<EmailAuthMode>('signin');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [signingIn, setSigningIn] = useState(false);
  const [checkingVerification, setCheckingVerification] = useState(false);
  const [resendingVerification, setResendingVerification] = useState(false);
  const [resendCooldownSec, setResendCooldownSec] = useState(0);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Support optional in-app Firebase action code URL (?mode=verifyEmail|resetPassword&oobCode=...)
  const [actionMode, setActionMode] = useState<'verifyEmail' | 'resetPassword' | null>(null);
  const [actionOobCode, setActionOobCode] = useState<string | null>(null);
  const [newResetPassword, setNewResetPassword] = useState('');
  const [completingAction, setCompletingAction] = useState(false);

  const [isDynamicAdmin, setIsDynamicAdmin] = useState(false);

  useEffect(() => {
    setRoleMode(initialRole);
  }, [initialRole]);

  useEffect(() => {
    if (roleMode !== 'client' && emailMode === 'register') {
      setEmailMode('signin');
    }
  }, [roleMode, emailMode]);

  useEffect(() => {
    let active = true;
    if (!user || !user.emailVerified) {
      setIsDynamicAdmin(false);
      return;
    }
    void checkAdminAccess(user).then((res) => {
      if (active) setIsDynamicAdmin(res);
    });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get('mode');
    const codeParam = params.get('oobCode');
    if ((modeParam === 'verifyEmail' || modeParam === 'resetPassword') && codeParam) {
      setActionMode(modeParam);
      setActionOobCode(codeParam);
    }
  }, []);

  useEffect(() => {
    if (resendCooldownSec <= 0) return;
    const timer = setInterval(() => {
      setResendCooldownSec((sec) => (sec > 0 ? sec - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldownSec]);

  // Auto-check verification when returning from inbox tab or periodically while pending
  useEffect(() => {
    if (!user || user.emailVerified) return;

    const checkVerification = async () => {
      try {
        const updated = await reloadCurrentUser();
        if (updated?.emailVerified) {
          onVerificationConfirmed?.();
          const detectedAdmin = await checkAdminAccess(updated);
          if (detectedAdmin) {
            onContinueToPortal('admin');
          } else {
            const deskProfile = await fetchDeskAgentProfile(updated);
            onContinueToPortal(deskProfile ? 'desk' : roleMode);
          }
        }
      } catch {
        // Ignore silent refresh errors
      }
    };

    window.addEventListener('focus', checkVerification);
    const intervalId = setInterval(() => {
      void checkVerification();
    }, 4000);

    return () => {
      window.removeEventListener('focus', checkVerification);
      clearInterval(intervalId);
    };
  }, [user, roleMode, onContinueToPortal, onVerificationConfirmed]);

  const isAdmin = isAdminUser(user) || isDynamicAdmin;

  const handleConfirmActionVerify = async () => {
    if (!actionOobCode) return;
    setAuthError(null);
    setAuthNotice(null);
    setCompletingAction(true);
    const res = await completeEmailVerificationCode(actionOobCode);
    setCompletingAction(false);

    if (res.verified) {
      setActionMode(null);
      setActionOobCode(null);
      if (typeof window !== 'undefined') {
        window.history.replaceState({}, '', '/portal');
      }
      onVerificationConfirmed?.();
      if (user) {
        const detectedAdmin = await checkAdminAccess(user);
        if (detectedAdmin) {
          onContinueToPortal('admin');
        } else {
          const deskProfile = await fetchDeskAgentProfile(user);
          onContinueToPortal(deskProfile ? 'desk' : roleMode);
        }
      } else {
        setAuthNotice('Email verified successfully! Sign in below to enter your Portal.');
      }
    } else if (res.error) {
      setAuthError(res.error);
    }
  };

  const handleConfirmActionPasswordReset = async (e: FormEvent) => {
    e.preventDefault();
    if (!actionOobCode) return;
    setAuthError(null);
    setAuthNotice(null);

    if (newResetPassword.length < 6) {
      setAuthError('New password must be at least 6 characters long.');
      return;
    }

    setCompletingAction(true);
    const res = await completePasswordResetCode(actionOobCode, newResetPassword);
    setCompletingAction(false);

    if (res.error) {
      setAuthError(res.error);
      return;
    }

    setActionMode(null);
    setActionOobCode(null);
    setNewResetPassword('');
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/portal');
    }
    setEmailMode('signin');
    setAuthNotice('Password updated! You can now sign in with your new password.');
  };

  const handleGoogleAuth = async (mode: LoginRoleMode) => {
    setRoleMode(mode);
    setAuthError(null);
    setAuthNotice(null);
    setSigningIn(true);

    const result = await signInWithGoogle();
    setSigningIn(false);

    if (result.error) {
      setAuthError(result.error);
      return;
    }

    if (result.user) {
      const detectedAdmin = await checkAdminAccess(result.user);
      if (mode === 'admin' && !detectedAdmin) {
        setAuthError(
          `Signed in as ${result.user.email}. Admin Console access requires an authorized Admin account provisioned by an existing Admin.`,
        );
        return;
      }
      if (mode === 'desk' && !detectedAdmin) {
        const deskProfile = await fetchDeskAgentProfile(result.user);
        if (!deskProfile) {
          setAuthError(
            `Signed in as ${result.user.email}, which is not yet provisioned as an active CA Desk Agent. Only an Admin can generate CA Desk Agent logins.`,
          );
          return;
        }
        onContinueToPortal('desk');
        return;
      }
      if (detectedAdmin) {
        onContinueToPortal('admin');
        return;
      }
      const deskProfile = await fetchDeskAgentProfile(result.user);
      onContinueToPortal(deskProfile ? 'desk' : 'client');
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setAuthError('Please enter a valid email address.');
      return;
    }

    if (emailMode === 'reset') {
      setSigningIn(true);
      const res = await sendPasswordReset(trimmedEmail);
      setSigningIn(false);
      if (res.error) {
        setAuthError(res.error);
      } else {
        setAuthNotice(
          `Password reset email sent to ${trimmedEmail}. Check your Inbox and Spam/Junk folder, open the newest email, set your new password on the reset page, and return here to Sign In.`,
        );
        setEmailMode('signin');
      }
      return;
    }

    if (password.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }

    if (emailMode === 'register') {
      if (roleMode !== 'client') {
        setAuthError(
          'Registration is restricted to Client accounts. Admin and CA Desk Agent logins are generated exclusively by an Administrator.',
        );
        return;
      }
      if (fullName.trim().length < 2) {
        setAuthError('Please enter your full name (minimum 2 characters).');
        return;
      }
      setSigningIn(true);
      const res = await registerWithEmailPassword(fullName, trimmedEmail, password);
      setSigningIn(false);

      if (res.error) {
        setAuthError(res.error);
        return;
      }

      if (res.user) {
        void dispatchAdminNotification({
          eventType: 'user_registered',
          actorName: fullName.trim().slice(0, 100) || res.user.email || 'New Client',
          actorEmail: res.user.email || trimmedEmail,
          summary: 'New client portal account registered via Email & Password',
          details: {
            'Account UID': res.user.uid,
            'Auth Method': 'Email & Password',
            'Access Mode': 'Client',
            'Verification Email Sent': res.verificationSent ? 'Yes' : 'No',
          },
        });
        setPassword('');
        setResendCooldownSec(45);
        setAuthNotice(
          res.verificationSent
            ? `Verification link sent to ${res.user.email}. Open that newest email and click the link—this screen will unlock automatically once verified.`
            : `Account created for ${res.user.email}. Click "Resend Verification Email" below to verify your email address.`,
        );
      }
      return;
    }

    setSigningIn(true);
    const res = await signInWithEmailPassword(trimmedEmail, password);
    setSigningIn(false);

    if (res.error) {
      setAuthError(res.error);
      return;
    }

    if (res.user) {
      if (!res.user.emailVerified) {
        setAuthNotice(
          `Signed in as ${res.user.email}. Please complete email verification using the link sent to your inbox, or click "Check Verification Status" below.`,
        );
        return;
      }

      const detectedAdmin = await checkAdminAccess(res.user);
      if (roleMode === 'admin' && !detectedAdmin) {
        setAuthError(
          `Signed in as ${res.user.email}. Admin Console access is restricted to authorized Admin accounts provisioned inside the Admin Console.`,
        );
        return;
      }
      if (roleMode === 'desk' && !detectedAdmin) {
        const deskProfile = await fetchDeskAgentProfile(res.user);
        if (!deskProfile) {
          setAuthError(
            `Signed in as ${res.user.email}, which is not yet provisioned as an active CA Desk Agent. Only an Admin can generate CA Desk Agent logins.`,
          );
          return;
        }
        onContinueToPortal('desk');
        return;
      }
      if (detectedAdmin) {
        onContinueToPortal('admin');
        return;
      }
      const deskProfile = await fetchDeskAgentProfile(res.user);
      onContinueToPortal(deskProfile ? 'desk' : 'client');
    }
  };

  const handleCheckVerification = async () => {
    setAuthError(null);
    setAuthNotice(null);
    setCheckingVerification(true);
    try {
      const updated = await reloadCurrentUser();
      if (updated?.emailVerified) {
        onVerificationConfirmed?.();
        const isDetectedAdmin = await checkAdminAccess(updated);
        if (isDetectedAdmin) {
          onContinueToPortal('admin');
        } else {
          const deskProfile = await fetchDeskAgentProfile(updated);
          onContinueToPortal(deskProfile ? 'desk' : roleMode);
        }
      } else {
        setAuthError(
          'Email verification not confirmed yet. Open the newest verification email in your Inbox/Spam, click the link, then press Check Verification Status again.',
        );
      }
    } catch {
      setAuthError('Unable to refresh verification status. Please sign out and sign back in.');
    } finally {
      setCheckingVerification(false);
    }
  };

  const handleResendVerification = async () => {
    if (resendCooldownSec > 0) return;
    setAuthError(null);
    setAuthNotice(null);
    setResendingVerification(true);
    const res = await resendVerificationEmail();
    setResendingVerification(false);
    if (res.error) {
      setAuthError(res.error);
    } else {
      setResendCooldownSec(45);
      setAuthNotice(
        `One fresh verification link was sent to ${user?.email}. Please open only this newest email (older links are automatically invalidated).`,
      );
    }
  };

  return (
    <section
      aria-label="Client and Admin Portal Login"
      className="min-h-[calc(100vh-4rem)] bg-slate-50 py-12 lg:py-16 flex items-center"
    >
      <div className="max-w-6xl w-full mx-auto px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0B192C] hover:text-[#9F7512] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to {FIRM_NAME} Home
          </button>
          <span className="text-xs text-slate-500">
            Client &amp; Admin Portal · Email/Password &amp; Google Authentication
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 rounded-xl overflow-hidden border border-slate-200 bg-white shadow-sm">
          <div className="lg:col-span-5 bg-[#0B192C] text-white p-8 lg:p-10 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#1D3557]">
            <div>
              <div className="inline-flex items-center gap-3 mb-6">
                <CaEmblem className="w-10 h-10 shrink-0" />
                <div>
                  <p className="font-display text-xl font-bold text-white">{FIRM_NAME}</p>
                  <p className="text-xs text-[#D9B44A]">
                    Chartered Accountants · Online &amp; Physical Chambers
                  </p>
                </div>
              </div>

              <h1 className="font-display text-2xl lg:text-3xl font-bold text-white leading-tight text-balance mb-4">
                Client &amp; Admin Portal Access
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed mb-8">
                Clients can register or sign in with Email &amp; Password or Google Authentication.
                Admin and CA Desk Agent credentials are issued strictly inside the Admin Console.
              </p>

              <div className="space-y-4 pt-6 border-t border-[#1D3557] text-xs text-slate-200">
                <div className="flex items-start gap-3">
                  <Lock className="w-4 h-4 text-[#D9B44A] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-white">Role-Scoped Portal Access</p>
                    <p className="text-slate-400 mt-0.5 leading-relaxed">
                      Clients can self-register anytime using Email &amp; Password or Google. CA
                      Desk Agents and Admin partners sign in using Admin-generated credentials.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-4 h-4 text-[#D9B44A] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-white">SHA-256 Document Integrity</p>
                    <p className="text-slate-400 mt-0.5 leading-relaxed">
                      Every consultation form, portal file, and support query is scoped strictly to
                      its verified owner or authorized CA partner.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-[#1D3557] space-y-2 text-xs text-slate-300">
              <p>
                Support Desk: <span className="text-white">{FIRM_EMAIL}</span>
              </p>
              <a
                href={buildWhatsAppUrl(
                  `Hello ${FIRM_NAME}, I need help accessing my Client or Admin portal account.`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[#D9B44A] font-semibold hover:underline"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                WhatsApp Support ({FIRM_PHONE_DISPLAY})
              </a>
            </div>
          </div>

          <div className="lg:col-span-7 p-8 lg:p-10 flex flex-col justify-center">
            {actionMode === 'verifyEmail' && actionOobCode ? (
              <div className="space-y-6">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-2">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#9F7512]">
                    <Mail className="w-4 h-4" />
                    Confirm Email Verification
                  </div>
                  <h2 className="font-display text-2xl font-bold text-[#0B192C]">
                    Complete Verification for Your Portal Account
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Click the button below to confirm your email address and unlock access to the{' '}
                    {FIRM_NAME} Portal.
                  </p>
                </div>

                {authError && (
                  <p role="alert" className="text-xs font-medium text-red-700 leading-relaxed">
                    {authError}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={completingAction}
                    onClick={() => void handleConfirmActionVerify()}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#0B192C] text-white text-sm font-semibold hover:bg-[#132642] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#D9B44A]" />
                    {completingAction ? 'Confirming Email...' : 'Complete Email Verification'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActionMode(null);
                      setActionOobCode(null);
                      if (typeof window !== 'undefined') {
                        window.history.replaceState({}, '', '/portal');
                      }
                    }}
                    className="px-4 py-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-600 hover:text-[#0B192C] cursor-pointer"
                  >
                    Back to Login
                  </button>
                </div>
              </div>
            ) : actionMode === 'resetPassword' && actionOobCode ? (
              <form onSubmit={handleConfirmActionPasswordReset} className="space-y-5">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#0B192C] mb-1">
                    Set a New Password
                  </h2>
                  <p className="text-sm text-slate-600">
                    Enter your new password below to regain access to your account.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="reset-new-password"
                    className="block text-xs font-semibold text-[#0B192C] mb-1"
                  >
                    New Password
                  </label>
                  <input
                    id="reset-new-password"
                    type="password"
                    required
                    value={newResetPassword}
                    onChange={(e) => setNewResetPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm focus:outline-none focus:border-[#0B192C]"
                  />
                </div>

                {authError && (
                  <p role="alert" className="text-xs font-medium text-red-700 leading-relaxed">
                    {authError}
                  </p>
                )}

                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={completingAction}
                    className="px-6 py-3 rounded-lg bg-[#0B192C] text-white text-sm font-semibold hover:bg-[#132642] disabled:opacity-60 cursor-pointer"
                  >
                    {completingAction ? 'Updating Password...' : 'Save New Password'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActionMode(null);
                      setActionOobCode(null);
                    }}
                    className="px-4 py-3 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : user && !user.emailVerified ? (
              <div className="space-y-6">
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 space-y-2.5">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#9F7512]">
                    <Mail className="w-4 h-4" />
                    Email Verification Pending
                  </div>
                  <h2 className="font-display text-2xl font-bold text-[#0B192C]">
                    Verify {user.email}
                  </h2>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    Open the newest verification email sent to{' '}
                    <strong className="text-[#0B192C]">{user.email}</strong> (check Spam/Junk too)
                    and click the link. This screen refreshes automatically—or click{' '}
                    <strong>Check Verification Status</strong> below.
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed pt-1">
                    If your inbox scanner already checked the link and displays &ldquo;expired or
                    already used&rdquo;, your account may already be verified—click{' '}
                    <strong>Check Verification Status &amp; Enter Portal</strong> first before
                    requesting a new email.
                  </p>
                </div>

                {authNotice && (
                  <p className="text-xs font-medium text-emerald-700 leading-relaxed">
                    {authNotice}
                  </p>
                )}
                {authError && (
                  <p role="alert" className="text-xs font-medium text-red-700 leading-relaxed">
                    {authError}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={checkingVerification}
                    onClick={() => void handleCheckVerification()}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#0B192C] text-white text-sm font-semibold hover:bg-[#132642] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#D9B44A]" />
                    {checkingVerification
                      ? 'Checking Status...'
                      : 'Check Verification Status & Enter Portal'}
                  </button>

                  <button
                    type="button"
                    disabled={resendingVerification || resendCooldownSec > 0}
                    onClick={() => void handleResendVerification()}
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#0B192C] hover:border-[#C59B27] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {resendingVerification
                      ? 'Sending...'
                      : resendCooldownSec > 0
                        ? `Resend Available (${resendCooldownSec}s)`
                        : 'Resend Verification Email'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAuthError(null);
                      setAuthNotice(null);
                      void signOutUser();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-600 hover:text-red-700 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              </div>
            ) : user ? (
              <div className="space-y-6">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-2">
                  <p className="text-xs font-semibold text-[#9F7512]">
                    {isAdmin
                      ? 'Authenticated · Admin Level Access'
                      : 'Authenticated · Client Account'}
                  </p>
                  <h2 className="font-display text-2xl font-bold text-[#0B192C]">
                    {user.displayName || user.email}
                  </h2>
                  <p className="text-sm text-slate-600">{user.email}</p>
                </div>

                {authError && (
                  <p role="alert" className="text-xs font-medium text-red-700 leading-relaxed">
                    {authError}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onContinueToPortal(isAdmin ? 'admin' : 'client')}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#0B192C] text-white text-sm font-semibold hover:bg-[#132642] transition-colors cursor-pointer"
                  >
                    {isAdmin ? 'Open Admin Management Console' : 'Continue to Client Workspace'}
                    <ArrowRight className="w-4 h-4 text-[#D9B44A]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => void signOutUser()}
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-600 hover:text-red-700 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div>
                  <span className="block text-xs font-semibold text-[#9F7512] mb-2.5">
                    1. Choose Access Mode
                  </span>
                  <div
                    role="tablist"
                    aria-label="Select login account type"
                    className="grid grid-cols-3 gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={roleMode === 'client'}
                      onClick={() => {
                        setRoleMode('client');
                        setAuthError(null);
                      }}
                      className={`py-2.5 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        roleMode === 'client'
                          ? 'bg-[#0B192C] text-white'
                          : 'text-slate-600 hover:text-[#0B192C]'
                      }`}
                    >
                      Client Login
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={roleMode === 'desk'}
                      onClick={() => {
                        setRoleMode('desk');
                        if (emailMode === 'register') setEmailMode('signin');
                        setAuthError(null);
                      }}
                      className={`py-2.5 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        roleMode === 'desk'
                          ? 'bg-[#0B192C] text-white'
                          : 'text-slate-600 hover:text-[#0B192C]'
                      }`}
                    >
                      CA Desk Agent
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={roleMode === 'admin'}
                      onClick={() => {
                        setRoleMode('admin');
                        if (emailMode === 'register') setEmailMode('signin');
                        setAuthError(null);
                      }}
                      className={`py-2.5 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        roleMode === 'admin'
                          ? 'bg-[#C59B27] text-[#07111E]'
                          : 'text-slate-600 hover:text-[#0B192C]'
                      }`}
                    >
                      Admin Login
                    </button>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 lg:p-6 space-y-4">
                  <div className="space-y-3 pb-3 border-b border-slate-200">
                    <div
                      role="tablist"
                      aria-label={
                        roleMode === 'client'
                          ? 'Select sign in, register, or password reset'
                          : 'Select sign in or password reset'
                      }
                      className={`grid ${roleMode === 'client' ? 'grid-cols-3' : 'grid-cols-2'} gap-1 p-1 bg-white border border-slate-200 rounded-lg`}
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={emailMode === 'signin'}
                        onClick={() => {
                          setEmailMode('signin');
                          setAuthError(null);
                          setAuthNotice(null);
                        }}
                        className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          emailMode === 'signin'
                            ? 'bg-[#0B192C] text-white'
                            : 'text-slate-600 hover:text-[#0B192C]'
                        }`}
                      >
                        Sign In
                      </button>
                      {roleMode === 'client' && (
                        <button
                          type="button"
                          role="tab"
                          aria-selected={emailMode === 'register'}
                          onClick={() => {
                            setEmailMode('register');
                            setAuthError(null);
                            setAuthNotice(null);
                          }}
                          className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            emailMode === 'register'
                              ? 'bg-[#0B192C] text-white'
                              : 'text-slate-600 hover:text-[#0B192C]'
                          }`}
                        >
                          Register
                        </button>
                      )}
                      <button
                        type="button"
                        role="tab"
                        aria-selected={emailMode === 'reset'}
                        onClick={() => {
                          setEmailMode('reset');
                          setAuthError(null);
                          setAuthNotice(null);
                        }}
                        className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          emailMode === 'reset'
                            ? 'bg-[#0B192C] text-white'
                            : 'text-slate-600 hover:text-[#0B192C]'
                        }`}
                      >
                        Reset Password
                      </button>
                    </div>

                    <h2 className="font-display text-lg font-bold text-[#0B192C]">
                      {emailMode === 'register' && roleMode === 'client'
                        ? 'Register New Client Account'
                        : emailMode === 'reset'
                          ? 'Reset Account Password'
                          : roleMode === 'client'
                            ? 'Sign In to Client Portal'
                            : roleMode === 'desk'
                              ? 'Sign In to CA Desk Profile'
                              : 'Sign In to Admin Console'}
                    </h2>

                    {roleMode !== 'client' && (
                      <p className="text-[11px] text-slate-600 bg-white border border-slate-200 rounded-lg px-3 py-2 leading-relaxed">
                        Self-registration is disabled for{' '}
                        <strong>
                          {roleMode === 'admin' ? 'Admin' : 'CA Desk Agent'}
                        </strong>{' '}
                        accounts. Login credentials are issued exclusively by an Administrator.
                      </p>
                    )}
                  </div>

                  <form onSubmit={handleEmailSubmit} className="space-y-3.5" noValidate>
                    {emailMode === 'register' && roleMode === 'client' && (
                      <div>
                        <label
                          htmlFor="login-fullname"
                          className="block text-xs font-semibold text-[#0B192C] mb-1"
                        >
                          Full Name / Organization Name
                        </label>
                        <input
                          id="login-fullname"
                          type="text"
                          required
                          maxLength={100}
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g. Rajesh Kumar"
                          className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm focus:outline-none focus:border-[#0B192C]"
                        />
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="login-email"
                        className="block text-xs font-semibold text-[#0B192C] mb-1"
                      >
                        Email Address
                      </label>
                      <input
                        id="login-email"
                        type="email"
                        required
                        autoComplete="email"
                        maxLength={120}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={roleMode === 'admin' ? 'partner@firm.com' : 'name@company.in'}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm focus:outline-none focus:border-[#0B192C]"
                      />
                    </div>

                    {emailMode !== 'reset' && (
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <label
                            htmlFor="login-password"
                            className="text-xs font-semibold text-[#0B192C]"
                          >
                            Password
                          </label>
                          {emailMode === 'signin' && (
                            <button
                              type="button"
                              onClick={() => {
                                setEmailMode('reset');
                                setAuthError(null);
                                setAuthNotice(null);
                              }}
                              className="text-[11px] font-semibold text-[#9F7512] hover:underline cursor-pointer"
                            >
                              Forgot password?
                            </button>
                          )}
                        </div>
                        <div className="relative">
                          <input
                            id="login-password"
                            type={showPassword ? 'text' : 'password'}
                            required
                            autoComplete={
                              emailMode === 'register' ? 'new-password' : 'current-password'
                            }
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Minimum 6 characters"
                            className="w-full px-3.5 py-2.5 pr-10 rounded-lg bg-white border border-slate-300 text-sm focus:outline-none focus:border-[#0B192C]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#0B192C] cursor-pointer p-1"
                          >
                            {showPassword ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    {authNotice && (
                      <p className="text-xs font-medium text-emerald-700 leading-relaxed">
                        {authNotice}
                      </p>
                    )}

                    {authError && (
                      <p role="alert" className="text-xs font-medium text-red-700 leading-relaxed">
                        {authError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={signingIn}
                      className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer ${
                        roleMode === 'admin'
                          ? 'bg-[#C59B27] text-[#07111E] hover:bg-[#D9B44A] font-bold'
                          : 'bg-[#0B192C] text-white hover:bg-[#132642]'
                      }`}
                    >
                      {emailMode === 'register' && roleMode === 'client' ? (
                        <UserPlus className="w-4 h-4" />
                      ) : (
                        <Mail className="w-4 h-4" />
                      )}
                      {signingIn
                        ? 'Please wait...'
                        : emailMode === 'register' && roleMode === 'client'
                          ? 'Register with Email & Password'
                          : emailMode === 'reset'
                            ? 'Send Password Reset Email'
                            : roleMode === 'admin'
                              ? 'Sign In to Admin Console'
                              : roleMode === 'desk'
                                ? 'Sign In to CA Desk Profile'
                                : 'Sign In to Client Portal'}
                    </button>
                  </form>
                </div>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-slate-200" />
                  <span className="shrink mx-3 text-xs font-medium text-slate-400">
                    {emailMode === 'register' && roleMode === 'client'
                      ? 'or register instantly with Google'
                      : 'or sign in with Google'}
                  </span>
                  <div className="flex-grow border-t border-slate-200" />
                </div>

                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void handleGoogleAuth(roleMode)}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-lg border border-slate-300 bg-white text-[#0B192C] text-sm font-semibold hover:border-[#C59B27] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4 text-[#9F7512]" />
                  {emailMode === 'register' && roleMode === 'client'
                    ? 'Register with Google'
                    : roleMode === 'admin'
                      ? 'Sign In as Admin with Google'
                      : roleMode === 'desk'
                        ? 'Sign In as Desk Agent with Google'
                        : 'Sign In as Client with Google'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
