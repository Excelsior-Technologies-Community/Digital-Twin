import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, ArrowRight, Mail } from 'lucide-react';
import AuthEditorialShell from '../components/auth/AuthEditorialShell';
import GoogleAuthButton from '../components/auth/GoogleAuthButton';
import OtpInputGrid from '../components/auth/OtpInputGrid';
import PasswordField from '../components/auth/PasswordField';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { useSEO } from '../hooks/useSEO';
import {
  extractRetryAfterSeconds,
  formatCooldownTime,
  getRateLimitMessage,
  isRateLimitError,
} from '../utils/rateLimit';
import { getSafeInternalRedirect } from '../utils/safeRedirect';

const PHONE_REGEX = /^[+\d][\d\s\-()]{6,19}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getMonogram = (fullName) => {
  const parts = String(fullName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'DT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const normalizePhoneInput = (value) => String(value || '').trim().replace(/\s+/g, ' ');

const validateStrongPassword = (password) => {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters.';
  }
  if (password.length > 72) {
    return 'Password must be 72 characters or fewer.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must include at least one uppercase letter.';
  }
  if (!/[a-z]/.test(password)) {
    return 'Password must include at least one lowercase letter.';
  }
  if (!/\d/.test(password)) {
    return 'Password must include at least one number.';
  }
  return '';
};

const extractApiErrorMessage = (error, fallback) =>
  error?.response?.data?.message ||
  error?.response?.data?.error ||
  (error?.code === 'ECONNABORTED' ? 'Request timed out. Please try again.' : fallback);

export default function SignUp() {
  const location = useLocation();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const { toast } = useToast();
  const { isAuthenticated, isInitializing, registerUser, verifySignupOtp, resendOtp } = useAuth();

  const resumeEmailRaw =
    typeof location.state?.resumeVerificationEmail === 'string'
      ? location.state.resumeVerificationEmail.trim().toLowerCase()
      : '';
  const redirectTarget = getSafeInternalRedirect(location.state?.from);
  const redirectState = redirectTarget ? { from: redirectTarget } : undefined;

  const [stage, setStage] = useState(() => (resumeEmailRaw ? 'otp' : 'details'));
  const [formData, setFormData] = useState(() => ({
    name: '',
    phone: '',
    email: resumeEmailRaw,
    password: '',
  }));
  const [otp, setOtp] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [otpExpiresInSeconds, setOtpExpiresInSeconds] = useState(() =>
    resumeEmailRaw ? null : 600
  );
  const [resendCooldownSeconds, setResendCooldownSeconds] = useState(0);
  const [submitCooldownSeconds, setSubmitCooldownSeconds] = useState(0);
  const [verifyCooldownSeconds, setVerifyCooldownSeconds] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleBusy, setIsGoogleBusy] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [confirmationEmailSent, setConfirmationEmailSent] = useState(true);

  const isSubmittingRef = useRef(false);
  const isResendingRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useSEO({
    title: 'Create Account — Digital Twin',
    description:
      'Create your Digital Twin Studio account to save resumes, monitor recruiter inquiries, and customize templates.',
    path: '/sign-up',
    noindex: true,
  });

  useEffect(() => {
    if (!isInitializing && isAuthenticated && stage !== 'confirmed') {
      navigate(redirectTarget || '/digital-twin', { replace: true });
    }
  }, [isInitializing, isAuthenticated, stage, redirectTarget, navigate]);

  useEffect(() => {
    if (stage !== 'otp') return undefined;

    const intervalId = setInterval(() => {
      setOtpExpiresInSeconds((prev) => (typeof prev === 'number' && prev > 0 ? prev - 1 : prev));
      setResendCooldownSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(intervalId);
  }, [stage]);

  useEffect(() => {
    if (submitCooldownSeconds <= 0) return undefined;

    const intervalId = setInterval(() => {
      setSubmitCooldownSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(intervalId);
  }, [submitCooldownSeconds]);

  useEffect(() => {
    if (verifyCooldownSeconds <= 0) return undefined;

    const intervalId = setInterval(() => {
      setVerifyCooldownSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(intervalId);
  }, [verifyCooldownSeconds]);

  const normalizedEmail = formData.email.trim().toLowerCase();
  const normalizedName = formData.name.trim();
  const normalizedPhone = normalizePhoneInput(formData.phone);
  const normalizedOtp = otp.replace(/\D/g, '').slice(0, 6);

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (formError) setFormError('');
  };

  const validateDetails = () => {
    const errors = {};
    if (normalizedName.length < 2 || normalizedName.length > 120) {
      errors.name = 'Full name must be between 2 and 120 characters.';
    }
    if (normalizedPhone.length < 7 || normalizedPhone.length > 20 || !PHONE_REGEX.test(normalizedPhone)) {
      errors.phone = 'Enter a valid phone number (7–20 digits or standard separators).';
    }
    if (!normalizedEmail || normalizedEmail.length > 190 || !EMAIL_REGEX.test(normalizedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }
    const passwordErr = validateStrongPassword(formData.password);
    if (passwordErr) {
      errors.password = passwordErr;
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingRef.current || isGoogleBusy || submitCooldownSeconds > 0) return;

    setFormError('');
    if (!validateDetails()) return;

    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      const response = await registerUser({
        name: normalizedName,
        phone: normalizedPhone,
        email: normalizedEmail,
        password: formData.password,
      });

      if (!isMountedRef.current) return;

      const meta = response?.data || {};
      const ttlMinutes = Number(meta.otpExpiresInMinutes) || 10;
      const cooldown = Number(meta.resendCooldownSeconds) || 60;

      setOtp('');
      setFieldErrors({});
      setOtpExpiresInSeconds(ttlMinutes * 60);
      setResendCooldownSeconds(cooldown);
      setStage('otp');
      toast.info('Verification code sent to your email.');
    } catch (error) {
      if (!isMountedRef.current) return;
      if (isRateLimitError(error)) {
        const waitSeconds = extractRetryAfterSeconds(error) || 60;
        setSubmitCooldownSeconds(waitSeconds);
        setResendCooldownSeconds(waitSeconds);
        setFormError(getRateLimitMessage(error, 'request another code'));
        return;
      }
      const message = extractApiErrorMessage(
        error,
        'Unable to create your account right now. Please try again.'
      );
      setFormError(message);
    } finally {
      isSubmittingRef.current = false;
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  const handleVerifyOtpSubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingRef.current || verifyCooldownSeconds > 0) return;

    setFormError('');
    if (!/^\d{6}$/.test(normalizedOtp)) {
      setFieldErrors({ otp: 'Please enter the 6-digit verification code sent to your email.' });
      return;
    }
    if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
      setFormError('Email address is missing. Return to the details step to re-enter it.');
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      const response = await verifySignupOtp({
        email: normalizedEmail,
        otp: normalizedOtp,
      });

      if (!isMountedRef.current) return;

      const verifiedUser = response?.data?.user;
      if (verifiedUser?.name) {
        setFormData((prev) => ({ ...prev, name: verifiedUser.name, email: verifiedUser.email || prev.email }));
      }
      setConfirmationEmailSent(response?.data?.confirmationEmailSent !== false);
      setFieldErrors({});
      setStage('confirmed');
      toast.success('Email verified. Your account is now active.');
    } catch (error) {
      if (!isMountedRef.current) return;
      if (isRateLimitError(error)) {
        const waitSeconds = extractRetryAfterSeconds(error);
        if (waitSeconds) {
          setVerifyCooldownSeconds(waitSeconds);
          setFormError(getRateLimitMessage(error, 'verify your code'));
        } else {
          setFormError(
            extractApiErrorMessage(
              error,
              'Too many incorrect verification attempts. Please request a new verification code.'
            )
          );
        }
        return;
      }
      const message = extractApiErrorMessage(
        error,
        'Unable to verify this code. Please check the digits or request a new OTP.'
      );
      setFormError(message);
    } finally {
      isSubmittingRef.current = false;
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  const handleResendOtp = async () => {
    if (isResendingRef.current || resendCooldownSeconds > 0 || !normalizedEmail) return;

    isResendingRef.current = true;
    setIsResending(true);
    setFormError('');
    setFieldErrors({});

    try {
      const response = await resendOtp({
        email: normalizedEmail,
        purpose: 'SIGNUP',
      });

      if (!isMountedRef.current) return;

      const meta = response?.data || {};
      const ttlMinutes = Number(meta.otpExpiresInMinutes) || 10;
      const cooldown = Number(meta.resendCooldownSeconds) || 60;

      setOtp('');
      setVerifyCooldownSeconds(0);
      setOtpExpiresInSeconds(ttlMinutes * 60);
      setResendCooldownSeconds(cooldown);
      toast.info('A fresh 6-digit verification code has been dispatched.');
    } catch (error) {
      if (!isMountedRef.current) return;
      if (isRateLimitError(error)) {
        const waitSeconds = extractRetryAfterSeconds(error) || 60;
        setResendCooldownSeconds(waitSeconds);
        setFormError(getRateLimitMessage(error, 'request another code'));
        return;
      }
      const message = extractApiErrorMessage(
        error,
        'Unable to resend verification code right now. Please try again.'
      );
      setFormError(message);
    } finally {
      isResendingRef.current = false;
      if (isMountedRef.current) {
        setIsResending(false);
      }
    }
  };

  const getStageStamp = () => {
    if (stage === 'confirmed') {
      return {
        label: 'VERIFIED',
        className:
          'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
      };
    }
    if (stage === 'otp') {
      return {
        label: 'AWAITING OTP',
        className:
          'bg-[#FFF1EB] text-[#8C3F24] border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30',
      };
    }
    return {
      label: 'DRAFT',
      className:
        'bg-[#EEF0F8] dark:bg-[#1B2032] text-[#6E748F] dark:text-[#7A819E] border-[#E2E5F0] dark:border-[#23293D]',
    };
  };

  const stageStamp = getStageStamp();
  const stageIndex = stage === 'details' ? 0 : stage === 'otp' ? 1 : 2;
  const monogram = getMonogram(formData.name);

  const progressionSteps = [
    { num: '01', label: 'Profile & Password' },
    { num: '02', label: 'Email OTP Check' },
    { num: '03', label: 'Confirmation Dispatched' },
  ];

  const leftPanel = (
    <div className="flex flex-col justify-between gap-4 h-full">
      <div className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-5 shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E2E5F0] dark:border-[#23293D]">
          <span className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E]">
            CANDIDATE CREDENTIAL
          </span>
          <span
            className={`px-2.5 py-0.5 rounded-full border font-mono font-bold text-[10px] uppercase tracking-widest ${stageStamp.className}`}
          >
            {stageStamp.label}
          </span>
        </div>

        <div className="py-3.5 flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="w-12 h-12 rounded-2xl bg-[#2D295E] dark:bg-[#8DB9F0] text-white dark:text-[#0B0E17] flex items-center justify-center font-display font-bold text-base tracking-tight shrink-0 select-none"
          >
            {monogram}
          </div>
          <div className="min-w-0">
            <p className="font-display font-bold text-base text-[#111322] dark:text-[#F4F6FB] tracking-tight truncate">
              {normalizedName || 'Your Full Name'}
            </p>
            <p className="font-sans text-xs text-[#4E536B] dark:text-[#A3A9C2] break-all mt-0.5">
              {normalizedEmail || 'name@domain.com'}
            </p>
          </div>
        </div>

        <div className="space-y-2 pt-3 border-t border-[#E2E5F0] dark:border-[#23293D] text-xs">
          <div className="flex items-center justify-between gap-4">
            <span className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] shrink-0">
              PHONE
            </span>
            <span className="font-sans font-medium text-[#111322] dark:text-[#F4F6FB] text-right truncate">
              {normalizedPhone || 'Not entered yet'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] shrink-0">
              VERIFICATION
            </span>
            <span
              className={`font-sans font-medium text-right ${
                stage === 'confirmed'
                  ? 'text-[#059669] dark:text-[#34D399]'
                  : 'text-[#111322] dark:text-[#F4F6FB]'
              }`}
            >
              {stage === 'confirmed' ? 'Confirmed & Active' : 'Email 6-Digit OTP'}
            </span>
          </div>
        </div>
      </div>

      <div className="hidden lg:block space-y-2 pt-1">
        <p className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] mb-2">
          ENROLLMENT SEQUENCE
        </p>
        <ol className="space-y-1.5 border-l border-[#E2E5F0] dark:border-[#23293D] pl-3.5">
          {progressionSteps.map((step, index) => {
            const isComplete = index < stageIndex || stage === 'confirmed';
            const isCurrent = index === stageIndex && stage !== 'confirmed';
            return (
              <li key={step.num} className="flex items-baseline justify-between gap-3">
                <span
                  className={`font-sans text-xs transition-colors ${
                    isComplete
                      ? 'text-[#059669] dark:text-[#34D399] font-semibold'
                      : isCurrent
                        ? 'text-[#111322] dark:text-[#F4F6FB] font-semibold'
                        : 'text-[#6E748F] dark:text-[#7A819E]'
                  }`}
                >
                  <span
                    className={`font-mono text-[11px] mr-2 ${
                      isComplete
                        ? 'text-[#059669] dark:text-[#34D399]'
                        : isCurrent
                          ? 'text-[#2D295E] dark:text-[#8DB9F0]'
                          : 'text-[#6E748F] dark:text-[#7A819E]'
                    }`}
                  >
                    {step.num}
                  </span>
                  {step.label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );

  const mobileCompactSummary = (
    <div className="flex items-center justify-between gap-3 bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl px-3.5 py-2.5">
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          aria-hidden="true"
          className="w-8 h-8 rounded-lg bg-[#2D295E] dark:bg-[#8DB9F0] text-white dark:text-[#0B0E17] flex items-center justify-center font-display font-bold text-xs tracking-tight shrink-0"
        >
          {monogram}
        </div>
        <div className="min-w-0">
          <p className="font-display font-bold text-xs text-[#111322] dark:text-[#F4F6FB] tracking-tight truncate">
            {normalizedName || 'Candidate Credential'}
          </p>
          <p className="font-sans text-[11px] text-[#4E536B] dark:text-[#A3A9C2] truncate">
            {normalizedEmail || 'Step 01 of 03'}
          </p>
        </div>
      </div>
      <span
        className={`px-2 py-0.5 rounded-full border font-mono font-bold text-[10px] uppercase tracking-widest shrink-0 ${stageStamp.className}`}
      >
        {stageStamp.label}
      </span>
    </div>
  );

  const getHeaderCopy = () => {
    if (stage === 'otp') {
      return {
        eyebrow: 'STEP 02 OF 03 • EMAIL VERIFICATION',
        title: 'Confirm your inbox.',
        subtitle:
          'Enter the 6-digit verification code we dispatched to activate your Digital Twin account.',
      };
    }
    if (stage === 'confirmed') {
      return {
        eyebrow: 'STEP 03 OF 03 • ACCOUNT CONFIRMED',
        title: 'Your credential is ready.',
        subtitle: 'Email verification is complete and your account is active for workspace sign-in.',
      };
    }
    return {
      eyebrow: 'STEP 01 OF 03 • NEW CREDENTIAL',
      title: 'Create your candidate account.',
      subtitle:
        'Register your verified identity to build, own, and share your interactive Digital Twin.',
    };
  };

  const headerCopy = getHeaderCopy();

  const stageMotion = shouldReduceMotion
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1, transition: { duration: 0.12 } },
        exit: { opacity: 0, transition: { duration: 0.1 } },
      }
    : {
        initial: { opacity: 0, y: 6 },
        animate: { opacity: 1, y: 0, transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] } },
        exit: { opacity: 0, y: -4, transition: { duration: 0.14 } },
      };

  return (
    <AuthEditorialShell
      eyebrow={headerCopy.eyebrow}
      title={headerCopy.title}
      subtitle={headerCopy.subtitle}
      leftPanel={leftPanel}
      mobileCompactSummary={mobileCompactSummary}
      topRightAction={{ to: '/sign-in', label: 'Sign In', state: redirectState }}
      stampLabel="CANDIDATE ENROLLMENT"
      footer={
        stage !== 'confirmed' && (
          <p>
            Already have a verified credential?{' '}
            <Link
              to="/sign-in"
              state={redirectState}
              className="font-semibold text-[#2D295E] dark:text-[#8DB9F0] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] rounded"
            >
              Sign in instead
            </Link>
          </p>
        )
      }
    >
      {formError && (
        <div
          role="alert"
          aria-live="assertive"
          className="mb-3.5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700 dark:text-rose-300" strokeWidth={1.75} aria-hidden="true" />
          <p className="font-medium leading-snug">{formError}</p>
        </div>
      )}

      <AnimatePresence mode="wait">
        {stage === 'details' && (
          <motion.div key="signup-stage-details" {...stageMotion}>
            <GoogleAuthButton
              compact
              label="Continue with Google"
              dividerLabel="or register with email"
              disabled={isSubmitting}
              cooldownSeconds={submitCooldownSeconds}
              onBusyChange={setIsGoogleBusy}
              onSuccess={(result) => {
                setFormError('');
                setFieldErrors({});
                toast.success('Signed in with Google.');
                const destination =
                  redirectTarget || (result?.activeTwinSlug ? '/digital-twin' : '/studio');
                navigate(destination, { replace: true });
              }}
              onError={(message) => setFormError(message)}
              onRateLimit={({ message, retryAfterSeconds }) => {
                setSubmitCooldownSeconds(retryAfterSeconds || 60);
                setFormError(message);
              }}
            />

            <form onSubmit={handleRegisterSubmit} noValidate className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="signup-name"
                    className="font-mono font-semibold text-[11px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block mb-1"
                  >
                    Full Name <span className="text-[#8C3F24] dark:text-[#F5B69E]">*</span>
                  </label>
                  <input
                    id="signup-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    required
                    disabled={isSubmitting || isGoogleBusy}
                    value={formData.name}
                    onChange={handleFieldChange}
                    placeholder="e.g. Manav Patel"
                    aria-invalid={Boolean(fieldErrors.name)}
                    aria-describedby={fieldErrors.name ? 'signup-name-error' : undefined}
                    className={`dt-input-sunlight w-full h-10 rounded-xl px-3.5 text-sm font-sans outline-none disabled:opacity-60 disabled:cursor-not-allowed ${
                      fieldErrors.name
                        ? 'dt-input-error border border-rose-300 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100 placeholder:text-rose-700/70'
                        : 'bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] text-[#111322] dark:text-[#F4F6FB] placeholder:text-[#6E748F] dark:placeholder:text-[#7A819E]'
                    }`}
                  />
                  {fieldErrors.name && (
                    <p id="signup-name-error" role="alert" className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="signup-phone"
                    className="font-mono font-semibold text-[11px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block mb-1"
                  >
                    Phone Number <span className="text-[#8C3F24] dark:text-[#F5B69E]">*</span>
                  </label>
                  <input
                    id="signup-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    required
                    disabled={isSubmitting || isGoogleBusy}
                    value={formData.phone}
                    onChange={handleFieldChange}
                    placeholder="e.g. +91 98765 43210"
                    aria-invalid={Boolean(fieldErrors.phone)}
                    aria-describedby={fieldErrors.phone ? 'signup-phone-error' : undefined}
                    className={`dt-input-sunlight w-full h-10 rounded-xl px-3.5 text-sm font-sans outline-none disabled:opacity-60 disabled:cursor-not-allowed ${
                      fieldErrors.phone
                        ? 'dt-input-error border border-rose-300 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100 placeholder:text-rose-700/70'
                        : 'bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] text-[#111322] dark:text-[#F4F6FB] placeholder:text-[#6E748F] dark:placeholder:text-[#7A819E]'
                    }`}
                  />
                  {fieldErrors.phone && (
                    <p id="signup-phone-error" role="alert" className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300">
                      {fieldErrors.phone}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="signup-email"
                  className="font-mono font-semibold text-[11px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block mb-1"
                >
                  Email Address <span className="text-[#8C3F24] dark:text-[#F5B69E]">*</span>
                </label>
                <input
                  id="signup-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  disabled={isSubmitting || isGoogleBusy}
                  value={formData.email}
                  onChange={handleFieldChange}
                  placeholder="you@domain.com"
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'signup-email-error' : undefined}
                  className={`dt-input-sunlight w-full h-10 rounded-xl px-3.5 text-sm font-sans outline-none disabled:opacity-60 disabled:cursor-not-allowed ${
                    fieldErrors.email
                      ? 'dt-input-error border border-rose-300 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100 placeholder:text-rose-700/70'
                      : 'bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] text-[#111322] dark:text-[#F4F6FB] placeholder:text-[#6E748F] dark:placeholder:text-[#7A819E]'
                  }`}
                />
                {fieldErrors.email && (
                  <p id="signup-email-error" role="alert" className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <PasswordField
                id="signup-password"
                name="password"
                label="Temporary Password"
                value={formData.password}
                onChange={handleFieldChange}
                placeholder="Create a strong password"
                autoComplete="new-password"
                error={fieldErrors.password}
                disabled={isSubmitting || isGoogleBusy}
                showRules={true}
                required={true}
              />

              <button
                type="submit"
                disabled={isSubmitting || isGoogleBusy || submitCooldownSeconds > 0}
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] font-sans font-semibold text-sm px-5 py-2.5 transition-all active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#131724]"
              >
                <span>
                  {isSubmitting
                    ? 'Sending Verification Code...'
                    : submitCooldownSeconds > 0
                      ? `Retry in ${formatCooldownTime(submitCooldownSeconds)}`
                      : 'Send Verification Code'}
                </span>
                {!isSubmitting && submitCooldownSeconds <= 0 && (
                  <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            </form>
          </motion.div>
        )}

        {stage === 'otp' && (
          <motion.form
            key="signup-stage-otp"
            onSubmit={handleVerifyOtpSubmit}
            noValidate
            {...stageMotion}
            className="space-y-3.5"
          >
            <div className="rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Mail className="w-4 h-4 text-[#2D295E] dark:text-[#8DB9F0] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="font-mono text-xs text-[#111322] dark:text-[#F4F6FB] truncate">
                  {normalizedEmail}
                </span>
              </div>
              <button
                type="button"
                disabled={isSubmitting || isResending}
                onClick={() => {
                  setFormError('');
                  setFieldErrors({});
                  setStage('details');
                }}
                className="shrink-0 min-h-[40px] sm:min-h-[34px] px-2.5 rounded-lg text-xs font-sans font-semibold text-[#2D295E] dark:text-[#8DB9F0] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
              >
                Change details
              </button>
            </div>

            <div>
              <OtpInputGrid
                value={otp}
                onChange={(nextValue) => {
                  setOtp(nextValue);
                  if (fieldErrors.otp) setFieldErrors((prev) => ({ ...prev, otp: '' }));
                  if (formError) setFormError('');
                }}
                disabled={isSubmitting}
                hasError={Boolean(fieldErrors.otp || formError)}
                expiresInSeconds={otpExpiresInSeconds}
                resendCooldownSeconds={resendCooldownSeconds}
                onResend={handleResendOtp}
                isResending={isResending}
                email={normalizedEmail}
              />
              {fieldErrors.otp && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {fieldErrors.otp}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting || verifyCooldownSeconds > 0 || normalizedOtp.length !== 6}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] font-sans font-semibold text-sm px-5 py-2.5 transition-all active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#131724]"
            >
              <span>
                {isSubmitting
                  ? 'Verifying Credential...'
                  : verifyCooldownSeconds > 0
                    ? `Retry in ${formatCooldownTime(verifyCooldownSeconds)}`
                    : 'Verify & Create Account'}
              </span>
              {!isSubmitting && verifyCooldownSeconds <= 0 && (
                <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          </motion.form>
        )}

        {stage === 'confirmed' && (
          <motion.div
            key="signup-stage-confirmed"
            {...stageMotion}
            className="space-y-4 pt-1"
          >
            <div className="inline-flex items-center px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30 font-mono font-bold text-[10px] uppercase tracking-widest">
              <span>EMAIL VERIFIED &amp; REGISTERED</span>
            </div>

            <div className="space-y-1.5">
              <h2 className="font-display font-bold text-lg sm:text-xl text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                Welcome, {normalizedName || 'Candidate'}
              </h2>
              <p className="font-sans text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                {confirmationEmailSent
                  ? `Your registration confirmation has been sent to ${normalizedEmail}. Sign in to launch Studio and publish your Digital Twin.`
                  : `Your account (${normalizedEmail}) is verified and active. Sign in now to launch Studio and publish your Digital Twin.`}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                navigate('/sign-in', {
                  state: {
                    verifiedEmail: normalizedEmail,
                    ...(redirectTarget ? { from: redirectTarget } : {}),
                  },
                })
              }
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] font-sans font-semibold text-sm px-5 py-2.5 transition-all active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#131724]"
            >
              <span>Proceed to Sign In</span>
              <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </AuthEditorialShell>
  );
}
