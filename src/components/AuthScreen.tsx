import { useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  GraduationCap,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Moon,
  RefreshCw,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase';

type AuthMode = 'signin' | 'register' | 'reset';

interface AuthScreenProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  unverifiedUser?: User | null;
  onVerificationComplete?: () => Promise<void>;
}

function isValidGmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return /^[^@\s]+@gmail\.com$/.test(normalized);
}

function mapAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect Gmail address or password. Please try again or reset your password.';
    case 'auth/email-already-in-use':
      return 'An account with this Gmail address already exists. Switch to Sign In instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid Gmail address (e.g., student@gmail.com).';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a minute before trying again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in popup was closed before completing. Please try again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Authentication settings. Use "Continue with Google" below or enable Email/Password in your Firebase Console.';
    default:
      return error instanceof Error
        ? error.message.replace(/^Firebase:\s*/i, '')
        : 'Authentication failed. Please try again.';
  }
}

export function AuthScreen({
  theme,
  onToggleTheme,
  unverifiedUser,
  onVerificationComplete,
}: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const resetMessages = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleGoogleSignIn = async () => {
    resetMessages();
    setIsGoogleLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setErrorMessage(mapAuthError(error));
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleSignIn = async (event: FormEvent) => {
    event.preventDefault();
    resetMessages();

    const trimmedEmail = email.trim();
    if (!isValidGmail(trimmedEmail)) {
      setErrorMessage('Please enter a valid Gmail address ending in @gmail.com.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
    } catch (error) {
      setErrorMessage(mapAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegister = async (event: FormEvent) => {
    event.preventDefault();
    resetMessages();

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setErrorMessage('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!isValidGmail(trimmedEmail)) {
      setErrorMessage('Registration requires a valid Gmail address ending in @gmail.com.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Please choose a password with at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter them carefully.');
      return;
    }

    setIsSubmitting(true);
    try {
      const credential = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      await updateProfile(credential.user, { displayName: trimmedName });
      await sendEmailVerification(credential.user);
      setSuccessMessage(
        `Account created! We sent a verification link to ${trimmedEmail}. Please verify your Gmail address to unlock cloud sync.`
      );
    } catch (error) {
      setErrorMessage(mapAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordReset = async (event: FormEvent) => {
    event.preventDefault();
    resetMessages();

    const trimmedEmail = email.trim();
    if (!isValidGmail(trimmedEmail)) {
      setErrorMessage('Enter the @gmail.com address associated with your account.');
      return;
    }

    setIsSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, trimmedEmail);
      setSuccessMessage(
        `Password reset link sent to ${trimmedEmail}. Check your Gmail inbox and spam folder.`
      );
    } catch (error) {
      setErrorMessage(mapAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (!unverifiedUser) return;
    resetMessages();
    setIsSubmitting(true);
    try {
      await sendEmailVerification(unverifiedUser);
      setSuccessMessage(
        `A fresh verification email has been sent to ${unverifiedUser.email || 'your Gmail'}.`
      );
    } catch (error) {
      setErrorMessage(mapAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCheckVerification = async () => {
    if (!unverifiedUser) return;
    resetMessages();
    setIsSubmitting(true);
    try {
      await unverifiedUser.reload();
      await unverifiedUser.getIdToken(true);
      if (auth.currentUser?.emailVerified) {
        if (onVerificationComplete) {
          await onVerificationComplete();
        }
      } else {
        setErrorMessage(
          'Your Gmail address is not verified yet. Please click the verification link in your inbox, then try again.'
        );
      }
    } catch (error) {
      setErrorMessage(mapAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Minimal Top Bar */}
      <header className="h-16 px-4 sm:px-6 flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-[#1E293B]/80 backdrop-blur-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-[#4F46E5] dark:bg-[#6366F1] text-white inline-flex items-center justify-center shrink-0">
            <GraduationCap className="w-[18px] h-[18px]" aria-hidden="true" />
          </span>
          <span className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            Study Strategist
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/70 inline-flex items-center justify-center transition-colors cursor-pointer"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4 text-slate-600" aria-hidden="true" />
          )}
        </button>
      </header>

      {/* Main Centered Auth Container */}
      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:py-14">
        <div className="w-full max-w-md">
          {unverifiedUser ? (
            /* Email Verification Gate */
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-2xl p-6 sm:p-8 space-y-5">
              <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-[#4F46E5] dark:text-[#6366F1] flex items-center justify-center">
                <Mail className="w-6 h-6" aria-hidden="true" />
              </div>

              <div>
                <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                  Verify your Gmail address
                </h1>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  We sent a verification link to{' '}
                  <strong className="font-semibold text-slate-900 dark:text-slate-100">
                    {unverifiedUser.email}
                  </strong>
                  . Confirm your email to sync your study guides, flashcards, and quiz mastery
                  streaks across devices.
                </p>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/40 text-rose-900 dark:text-rose-200 text-sm flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {successMessage && (
                <div
                  role="status"
                  className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-200 text-sm flex items-start gap-2.5"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{successMessage}</span>
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleCheckVerification}
                  disabled={isSubmitting}
                  className="w-full h-11 px-4 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 dark:bg-[#6366F1] dark:hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {isSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4" />
                  )}
                  <span>I&apos;ve Verified — Continue</span>
                </button>

                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={isSubmitting}
                  className="w-full h-11 px-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/70 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors cursor-pointer"
                >
                  Resend Verification Email
                </button>

                <button
                  type="button"
                  onClick={() => void signOut(auth)}
                  className="w-full h-10 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
                >
                  Sign out and use another account
                </button>
              </div>
            </div>
          ) : (
            /* Sign In / Create Account / Forgot Password Card */
            <div className="space-y-6">
              <div className="text-center">
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 [text-wrap:balance]">
                  {mode === 'signin'
                    ? 'Welcome back to Study Strategist'
                    : mode === 'register'
                    ? 'Create your student account'
                    : 'Reset your password'}
                </h1>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                  {mode === 'signin'
                    ? 'Sign in with your Gmail account to access your synced study guides and mastery streaks.'
                    : mode === 'register'
                    ? 'Register with a valid @gmail.com address to sync lectures across phone, tablet, and desktop.'
                    : 'Enter your @gmail.com address and we will send you a password reset link.'}
                </p>
              </div>

              <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-2xl overflow-hidden">
                {mode !== 'reset' && (
                  <div
                    className="grid grid-cols-2 p-1.5 m-5 mb-0 bg-slate-100 dark:bg-[#0F172A]/80 rounded-xl"
                    role="tablist"
                    aria-label="Authentication mode"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === 'signin'}
                      onClick={() => {
                        setMode('signin');
                        resetMessages();
                      }}
                      className={[
                        'h-10 rounded-lg text-sm font-medium transition-all cursor-pointer',
                        mode === 'signin'
                          ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100',
                      ].join(' ')}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === 'register'}
                      onClick={() => {
                        setMode('register');
                        resetMessages();
                      }}
                      className={[
                        'h-10 rounded-lg text-sm font-medium transition-all cursor-pointer',
                        mode === 'register'
                          ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100',
                      ].join(' ')}
                    >
                      Create Account
                    </button>
                  </div>
                )}

                <div className="p-5 sm:p-6 space-y-5">
                  {errorMessage && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/40 text-rose-900 dark:text-rose-200 text-sm flex items-start gap-2.5"
                    >
                      <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{errorMessage}</span>
                    </div>
                  )}

                  {successMessage && (
                    <div
                      role="status"
                      className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-200 text-sm flex items-start gap-2.5"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{successMessage}</span>
                    </div>
                  )}

                  {mode === 'signin' && (
                    <form onSubmit={handleSignIn} className="space-y-4">
                      <div>
                        <label
                          htmlFor="signin-email"
                          className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
                        >
                          Gmail address
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="signin-email"
                            type="email"
                            autoComplete="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="yourname@gmail.com"
                            className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#6366F1] focus:ring-2 focus:ring-indigo-500/20"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label
                            htmlFor="signin-password"
                            className="text-xs font-medium text-slate-600 dark:text-slate-300"
                          >
                            Password
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setMode('reset');
                              resetMessages();
                            }}
                            className="text-xs font-medium text-[#4F46E5] dark:text-indigo-400 hover:underline cursor-pointer"
                          >
                            Forgot password?
                          </button>
                        </div>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="signin-password"
                            type="password"
                            autoComplete="current-password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Enter your password"
                            className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#6366F1] focus:ring-2 focus:ring-indigo-500/20"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={isSubmitting || isGoogleLoading}
                        className="w-full h-11 px-4 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 dark:bg-[#6366F1] dark:hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                        <span>Sign In</span>
                      </button>
                    </form>
                  )}

                  {mode === 'register' && (
                    <form onSubmit={handleRegister} className="space-y-4">
                      <div>
                        <label
                          htmlFor="register-name"
                          className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
                        >
                          Full name
                        </label>
                        <div className="relative">
                          <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="register-name"
                            type="text"
                            autoComplete="name"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Alex Rivera"
                            className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#6366F1] focus:ring-2 focus:ring-indigo-500/20"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="register-email"
                          className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
                        >
                          Gmail address <span className="text-slate-400 font-normal">(@gmail.com required)</span>
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="register-email"
                            type="email"
                            autoComplete="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="yourname@gmail.com"
                            className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#6366F1] focus:ring-2 focus:ring-indigo-500/20"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="register-password"
                            className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
                          >
                            Password
                          </label>
                          <input
                            id="register-password"
                            type="password"
                            autoComplete="new-password"
                            required
                            minLength={6}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Min 6 chars"
                            className="w-full h-11 px-3.5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#6366F1] focus:ring-2 focus:ring-indigo-500/20"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="register-confirm"
                            className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
                          >
                            Confirm password
                          </label>
                          <input
                            id="register-confirm"
                            type="password"
                            autoComplete="new-password"
                            required
                            minLength={6}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Repeat password"
                            className="w-full h-11 px-3.5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#6366F1] focus:ring-2 focus:ring-indigo-500/20"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={isSubmitting || isGoogleLoading}
                        className="w-full h-11 px-4 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 dark:bg-[#6366F1] dark:hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                        <span>Create Account</span>
                      </button>
                    </form>
                  )}

                  {mode === 'reset' && (
                    <form onSubmit={handlePasswordReset} className="space-y-4">
                      <div>
                        <label
                          htmlFor="reset-email"
                          className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
                        >
                          Gmail address
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="reset-email"
                            type="email"
                            autoComplete="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="yourname@gmail.com"
                            className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#6366F1] focus:ring-2 focus:ring-indigo-500/20"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full h-11 px-4 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 dark:bg-[#6366F1] dark:hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        {isSubmitting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <KeyRound className="w-4 h-4" />
                        )}
                        <span>Send Password Reset Link</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMode('signin');
                          resetMessages();
                        }}
                        className="w-full h-10 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Back to Sign In</span>
                      </button>
                    </form>
                  )}

                  {mode !== 'reset' && (
                    <>
                      <div className="relative">
                        <div className="absolute inset-0 flex items-center" aria-hidden="true">
                          <div className="w-full border-t border-slate-200 dark:border-slate-700" />
                        </div>
                        <div className="relative flex justify-center text-xs">
                          <span className="px-3 bg-white dark:bg-[#1E293B] text-slate-400 dark:text-slate-500">
                            or continue instantly with Google
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleGoogleSignIn}
                        disabled={isSubmitting || isGoogleLoading}
                        className="w-full h-11 px-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 disabled:opacity-50 text-slate-800 dark:text-slate-100 text-sm font-medium inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                      >
                        {isGoogleLoading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                            <path
                              fill="#4285F4"
                              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                            />
                            <path
                              fill="#34A853"
                              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                            />
                            <path
                              fill="#FBBC05"
                              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                            />
                            <path
                              fill="#EA4335"
                              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                            />
                          </svg>
                        )}
                        <span>Continue with Google (Gmail)</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
