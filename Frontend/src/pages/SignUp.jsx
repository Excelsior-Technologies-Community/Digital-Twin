import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, ArrowRight, CheckCircle2, Mail } from 'lucide-react';
import AuthEditorialShell from '../components/auth/AuthEditorialShell';
import OtpInputGrid from '../components/auth/OtpInputGrid';
import PasswordField from '../components/auth/PasswordField';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';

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
  const [isSubmitting, setIsSubmitting] = useState(false);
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

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Create Account — Digital Twin';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  useEffect(() => {
    if (!isInitializing && isAuthenticated && stage !== 'confirmed') {
      navigate('/digital-twin', { replace: true });
    }
  }, [isInitializing, isAuthenticated, stage, navigate]);

  useEffect(() => {
    if (stage !== 'otp') return undefined;

    const intervalId = setInterval(() => {
      setOtpExpiresInSeconds((prev) => (typeof prev === 'number' && prev > 0 ? prev - 1 : prev));
      setResendCooldownSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(intervalId);
  }, [stage]);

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
    if (isSubmittingRef.current) return;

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
      if (error?.response?.status === 429 && error?.response?.data?.retryAfterSeconds) {
        setResendCooldownSeconds(Number(error.response.data.retryAfterSeconds));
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
    if (isSubmittingRef.current) return;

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
      setOtpExpiresInSeconds(ttlMinutes * 60);
      setResendCooldownSeconds(cooldown);
      toast.info('A fresh 6-digit verification code has been dispatched.');
    } catch (error) {
      if (!isMountedRef.current) return;
      if (error?.response?.status === 429 && error?.response?.data?.retryAfterSeconds) {
        setResendCooldownSeconds(Number(error.response.data.retryAfterSeconds));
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
          'bg-[#047857]/10 dark:bg-[#10B981]/15 text-[#047857] dark:text-[#34D399] border-[#047857]/25 dark:border-[#10B981]/30',
      };
    }
    if (stage === 'otp') {
      return {
        label: 'AWAITING OTP',
        className:
          'bg-[#B25B3E]/10 dark:bg-[#E07A5F]/15 text-[#B25B3E] dark:text-[#E07A5F] border-[#B25B3E]/30 dark:border-[#E07A5F]/35',
      };
    }
    return {
      label: 'DRAFT',
      className:
        'bg-[#F3EFE9] dark:bg-[#0F172A] text-[#6E6860] dark:text-[#94A3B8] border-[#E5E1D8] dark:border-[#334155]',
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
    <div className="flex flex-col justify-between gap-8 h-full">
      <div className="bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] rounded-2xl p-6 shadow-sm shadow-[#1D2B3A]/5 dark:shadow-black/30">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E5E1D8] dark:border-[#334155]">
          <span className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8]">
            CANDIDATE CREDENTIAL
          </span>
          <span
            className={`px-2.5 py-0.5 rounded-full border font-mono font-bold text-[10px] uppercase tracking-widest ${stageStamp.className}`}
          >
            {stageStamp.label}
          </span>
        </div>

        <div className="py-5 flex items-center gap-4">
          <div
            aria-hidden="true"
            className="w-14 h-14 rounded-2xl bg-[#1D2B3A] dark:bg-[#B25B3E] text-[#FCFAF6] flex items-center justify-center font-serif font-bold text-lg tracking-tight shrink-0 select-none"
          >
            {monogram}
          </div>
          <div className="min-w-0">
            <p className="font-serif font-bold text-lg text-[#1D2B3A] dark:text-[#F8FAFC] truncate">
              {normalizedName || 'Your Full Name'}
            </p>
            <p className="text-xs sm:text-sm text-[#5C5751] dark:text-[#CBD5E1] break-all mt-0.5">
              {normalizedEmail || 'name@domain.com'}
            </p>
          </div>
        </div>

        <div className="space-y-3 pt-4 border-t border-[#E5E1D8] dark:border-[#334155] text-xs">
          <div className="flex items-center justify-between gap-4">
            <span className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8] shrink-0">
              PHONE
            </span>
            <span className="font-sans font-medium text-[#1D2B3A] dark:text-[#F8FAFC] text-right truncate">
              {normalizedPhone || 'Not entered yet'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8] shrink-0">
              VERIFICATION
            </span>
            <span
              className={`font-sans font-medium text-right ${
                stage === 'confirmed'
                  ? 'text-[#047857] dark:text-[#34D399]'
                  : 'text-[#1D2B3A] dark:text-[#F8FAFC]'
              }`}
            >
              {stage === 'confirmed' ? 'Confirmed & Active' : 'Email 6-Digit OTP'}
            </span>
          </div>
        </div>
      </div>

      <div className="hidden lg:block space-y-2.5 pt-2">
        <p className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8] mb-3">
          ENROLLMENT SEQUENCE
        </p>
        <ol className="space-y-2.5 border-l border-[#E5E1D8] dark:border-[#334155] pl-4">
          {progressionSteps.map((step, index) => {
            const isComplete = index < stageIndex || stage === 'confirmed';
            const isCurrent = index === stageIndex && stage !== 'confirmed';
            return (
              <li key={step.num} className="flex items-baseline justify-between gap-3">
                <span
                  className={`font-sans text-xs transition-colors ${
                    isComplete
                      ? 'text-[#047857] dark:text-[#34D399] font-semibold'
                      : isCurrent
                        ? 'text-[#1D2B3A] dark:text-[#F8FAFC] font-semibold'
                        : 'text-[#6E6860] dark:text-[#94A3B8]'
                  }`}
                >
                  <span
                    className={`font-mono text-[11px] mr-2 ${
                      isComplete
                        ? 'text-[#047857] dark:text-[#34D399]'
                        : isCurrent
                          ? 'text-[#B25B3E] dark:text-[#E07A5F]'
                          : 'text-[#6E6860] dark:text-[#94A3B8]'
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
    <div className="flex items-center justify-between gap-3 bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] rounded-xl px-3.5 py-2.5">
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          aria-hidden="true"
          className="w-8 h-8 rounded-lg bg-[#1D2B3A] dark:bg-[#B25B3E] text-[#FCFAF6] flex items-center justify-center font-serif font-bold text-xs shrink-0"
        >
          {monogram}
        </div>
        <div className="min-w-0">
          <p className="font-serif font-bold text-xs text-[#1D2B3A] dark:text-[#F8FAFC] truncate">
            {normalizedName || 'Candidate Credential'}
          </p>
          <p className="text-[11px] text-[#5C5751] dark:text-[#CBD5E1] truncate">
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
      topRightAction={{ to: '/sign-in', label: 'Sign In' }}
      stampLabel="CANDIDATE ENROLLMENT"
      footer={
        stage !== 'confirmed' && (
          <p>
            Already have a verified credential?{' '}
            <Link
              to="/sign-in"
              className="font-semibold text-[#B25B3E] dark:text-[#E07A5F] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E] rounded"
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
          className="mb-5 p-3.5 rounded-xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 flex items-start gap-2.5 text-xs sm:text-sm text-rose-800 dark:text-rose-200"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700 dark:text-rose-300" aria-hidden="true" />
          <p className="font-medium leading-relaxed">{formError}</p>
        </div>
      )}

      <AnimatePresence mode="wait">
        {stage === 'details' && (
          <motion.form
            key="signup-stage-details"
            onSubmit={handleRegisterSubmit}
            noValidate
            {...stageMotion}
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="signup-name"
                className="font-mono font-semibold text-[11px] uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8] block mb-2"
              >
                Full Name <span className="text-[#B25B3E] dark:text-[#E07A5F]">*</span>
              </label>
              <input
                id="signup-name"
                name="name"
                type="text"
                autoComplete="name"
                required
                disabled={isSubmitting}
                value={formData.name}
                onChange={handleFieldChange}
                placeholder="e.g. Manav Patel"
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? 'signup-name-error' : undefined}
                className={`w-full rounded-xl px-4 py-3 text-sm sm:text-base font-sans transition-all outline-none disabled:opacity-60 disabled:cursor-not-allowed ${
                  fieldErrors.name
                    ? 'border border-rose-300 dark:border-rose-700 bg-rose-50/90 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100 placeholder:text-rose-700/70 focus:ring-2 focus:ring-rose-500/25'
                    : 'bg-[#FCFAF6] dark:bg-[#0F172A]/85 border border-[#E5E1D8] dark:border-[#334155] text-[#1D2B3A] dark:text-[#F8FAFC] placeholder:text-[#6E6860] dark:placeholder:text-[#94A3B8] focus:border-[#B25B3E] dark:focus:border-[#E07A5F] focus:ring-2 focus:ring-[#B25B3E]/20'
                }`}
              />
              {fieldErrors.name && (
                <p id="signup-name-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="signup-phone"
                className="font-mono font-semibold text-[11px] uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8] block mb-2"
              >
                Phone Number <span className="text-[#B25B3E] dark:text-[#E07A5F]">*</span>
              </label>
              <input
                id="signup-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                disabled={isSubmitting}
                value={formData.phone}
                onChange={handleFieldChange}
                placeholder="e.g. +91 98765 43210"
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={fieldErrors.phone ? 'signup-phone-error' : undefined}
                className={`w-full rounded-xl px-4 py-3 text-sm sm:text-base font-sans transition-all outline-none disabled:opacity-60 disabled:cursor-not-allowed ${
                  fieldErrors.phone
                    ? 'border border-rose-300 dark:border-rose-700 bg-rose-50/90 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100 placeholder:text-rose-700/70 focus:ring-2 focus:ring-rose-500/25'
                    : 'bg-[#FCFAF6] dark:bg-[#0F172A]/85 border border-[#E5E1D8] dark:border-[#334155] text-[#1D2B3A] dark:text-[#F8FAFC] placeholder:text-[#6E6860] dark:placeholder:text-[#94A3B8] focus:border-[#B25B3E] dark:focus:border-[#E07A5F] focus:ring-2 focus:ring-[#B25B3E]/20'
                }`}
              />
              {fieldErrors.phone && (
                <p id="signup-phone-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {fieldErrors.phone}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="signup-email"
                className="font-mono font-semibold text-[11px] uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8] block mb-2"
              >
                Email Address <span className="text-[#B25B3E] dark:text-[#E07A5F]">*</span>
              </label>
              <input
                id="signup-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                disabled={isSubmitting}
                value={formData.email}
                onChange={handleFieldChange}
                placeholder="you@domain.com"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'signup-email-error' : undefined}
                className={`w-full rounded-xl px-4 py-3 text-sm sm:text-base font-sans transition-all outline-none disabled:opacity-60 disabled:cursor-not-allowed ${
                  fieldErrors.email
                    ? 'border border-rose-300 dark:border-rose-700 bg-rose-50/90 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100 placeholder:text-rose-700/70 focus:ring-2 focus:ring-rose-500/25'
                    : 'bg-[#FCFAF6] dark:bg-[#0F172A]/85 border border-[#E5E1D8] dark:border-[#334155] text-[#1D2B3A] dark:text-[#F8FAFC] placeholder:text-[#6E6860] dark:placeholder:text-[#94A3B8] focus:border-[#B25B3E] dark:focus:border-[#E07A5F] focus:ring-2 focus:ring-[#B25B3E]/20'
                }`}
              />
              {fieldErrors.email && (
                <p id="signup-email-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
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
              disabled={isSubmitting}
              showRules={true}
              required={true}
            />

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[44px] mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-[#B25B3E] hover:bg-[#9E4D32] dark:bg-[#E07A5F] dark:hover:bg-[#CA6A4F] text-[#FFFFFF] dark:text-[#0F172A] font-sans font-semibold text-sm sm:text-base px-5 py-3 transition-all active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
            >
              <span>{isSubmitting ? 'Sending Verification Code...' : 'Send Verification Code'}</span>
              {!isSubmitting && <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
            </button>
          </motion.form>
        )}

        {stage === 'otp' && (
          <motion.form
            key="signup-stage-otp"
            onSubmit={handleVerifyOtpSubmit}
            noValidate
            {...stageMotion}
            className="space-y-5"
          >
            <div className="rounded-xl bg-[#F3EFE9] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Mail className="w-4 h-4 text-[#B25B3E] dark:text-[#E07A5F] shrink-0" aria-hidden="true" />
                <span className="font-mono text-xs text-[#1D2B3A] dark:text-[#F8FAFC] truncate">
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
                className="shrink-0 min-h-[36px] px-2.5 rounded-lg text-xs font-sans font-semibold text-[#B25B3E] dark:text-[#E07A5F] hover:bg-[#EDE8DF] dark:hover:bg-[#334155] transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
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
                <p role="alert" className="mt-2 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {fieldErrors.otp}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting || normalizedOtp.length !== 6}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#B25B3E] hover:bg-[#9E4D32] dark:bg-[#E07A5F] dark:hover:bg-[#CA6A4F] text-[#FFFFFF] dark:text-[#0F172A] font-sans font-semibold text-sm sm:text-base px-5 py-3 transition-all active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
            >
              <span>{isSubmitting ? 'Verifying Credential...' : 'Verify & Create Account'}</span>
              {!isSubmitting && <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
            </button>
          </motion.form>
        )}

        {stage === 'confirmed' && (
          <motion.div
            key="signup-stage-confirmed"
            {...stageMotion}
            className="bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] rounded-2xl p-6 space-y-5 shadow-sm shadow-[#1D2B3A]/5 dark:shadow-black/30"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#047857]/10 dark:bg-[#10B981]/15 border border-[#047857]/25 dark:border-[#10B981]/30 text-[#047857] dark:text-[#34D399] font-mono font-bold text-[10px] uppercase tracking-widest">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>EMAIL VERIFIED &amp; REGISTERED</span>
            </div>

            <div className="space-y-2">
              <h2 className="font-serif font-bold text-xl text-[#1D2B3A] dark:text-[#F8FAFC]">
                Welcome, {normalizedName || 'Candidate'}
              </h2>
              <p className="text-sm text-[#5C5751] dark:text-[#CBD5E1] leading-relaxed">
                {confirmationEmailSent
                  ? `Your registration confirmation has been sent to ${normalizedEmail}. Sign in to launch Studio and publish your Digital Twin.`
                  : `Your account (${normalizedEmail}) is verified and active. Sign in now to launch Studio and publish your Digital Twin.`}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                navigate('/sign-in', {
                  state: { verifiedEmail: normalizedEmail },
                })
              }
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#B25B3E] hover:bg-[#9E4D32] dark:bg-[#E07A5F] dark:hover:bg-[#CA6A4F] text-[#FFFFFF] dark:text-[#0F172A] font-sans font-semibold text-sm sm:text-base px-5 py-3 transition-all active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
            >
              <span>Proceed to Sign In</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </AuthEditorialShell>
  );
}
