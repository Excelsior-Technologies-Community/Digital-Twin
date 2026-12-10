import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, ArrowRight, CheckCircle2, Mail } from 'lucide-react';
import AuthEditorialShell from '../components/auth/AuthEditorialShell';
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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validateStrongPassword = (password) => {
  if (typeof password !== 'string' || password.length < 8) {
    return 'New password must be at least 8 characters.';
  }
  if (password.length > 72) {
    return 'New password must be 72 characters or fewer.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'New password must include at least one uppercase letter.';
  }
  if (!/[a-z]/.test(password)) {
    return 'New password must include at least one lowercase letter.';
  }
  if (!/\d/.test(password)) {
    return 'New password must include at least one number.';
  }
  return '';
};

const extractApiErrorMessage = (error, fallback) =>
  error?.response?.data?.message ||
  error?.response?.data?.error ||
  (error?.code === 'ECONNABORTED' ? 'Request timed out. Please try again.' : fallback);

export default function ForgotPassword() {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const { toast } = useToast();
  const { requestPasswordReset, resendOtp, resetPassword } = useAuth();

  const [stage, setStage] = useState('identify');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [otpExpiresInSeconds, setOtpExpiresInSeconds] = useState(600);
  const [resendCooldownSeconds, setResendCooldownSeconds] = useState(0);
  const [identifyCooldownSeconds, setIdentifyCooldownSeconds] = useState(0);
  const [resetCooldownSeconds, setResetCooldownSeconds] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);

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
    title: 'Reset Password — Digital Twin',
    description:
      'Recover access to your Digital Twin Studio account using OTP email verification.',
    path: '/forgot-password',
    noindex: true,
  });

  useEffect(() => {
    if (stage !== 'reset') return undefined;

    const intervalId = setInterval(() => {
      setOtpExpiresInSeconds((prev) => (prev > 0 ? prev - 1 : 0));
      setResendCooldownSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(intervalId);
  }, [stage]);

  useEffect(() => {
    if (identifyCooldownSeconds <= 0) return undefined;

    const intervalId = setInterval(() => {
      setIdentifyCooldownSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(intervalId);
  }, [identifyCooldownSeconds]);

  useEffect(() => {
    if (resetCooldownSeconds <= 0) return undefined;

    const intervalId = setInterval(() => {
      setResetCooldownSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(intervalId);
  }, [resetCooldownSeconds]);

  const normalizedEmail = email.trim().toLowerCase();
  const normalizedOtp = otp.replace(/\D/g, '').slice(0, 6);

  const handleIdentifySubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingRef.current || identifyCooldownSeconds > 0) return;

    setFormError('');
    if (!normalizedEmail || normalizedEmail.length > 190 || !EMAIL_REGEX.test(normalizedEmail)) {
      setFieldErrors({ email: 'Please enter a valid email address.' });
      return;
    }

    setFieldErrors({});
    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      const response = await requestPasswordReset({ email: normalizedEmail });
      if (!isMountedRef.current) return;

      const meta = response?.data || {};
      const ttlMinutes = Number(meta.otpExpiresInMinutes) || 10;
      const cooldown = Number(meta.resendCooldownSeconds) || 60;

      setOtp('');
      setNewPassword('');
      setConfirmPassword('');
      setOtpExpiresInSeconds(ttlMinutes * 60);
      setResendCooldownSeconds(cooldown);
      setStage('reset');
      toast.info('If a verified account exists, a reset code has been sent.');
    } catch (error) {
      if (!isMountedRef.current) return;
      if (isRateLimitError(error)) {
        const waitSeconds = extractRetryAfterSeconds(error) || 60;
        setIdentifyCooldownSeconds(waitSeconds);
        setResendCooldownSeconds(waitSeconds);
        setFormError(getRateLimitMessage(error, 'request another code'));
        return;
      }
      const message = extractApiErrorMessage(
        error,
        'Unable to dispatch reset code right now. Please try again.'
      );
      setFormError(message);
    } finally {
      isSubmittingRef.current = false;
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  const handleResendResetOtp = async () => {
    if (isResendingRef.current || resendCooldownSeconds > 0 || !normalizedEmail) return;

    isResendingRef.current = true;
    setIsResending(true);
    setFormError('');
    setFieldErrors((prev) => ({ ...prev, otp: '' }));

    try {
      const response = await resendOtp({
        email: normalizedEmail,
        purpose: 'RESET_PASSWORD',
      });

      if (!isMountedRef.current) return;

      const meta = response?.data || {};
      const ttlMinutes = Number(meta.otpExpiresInMinutes) || 10;
      const cooldown = Number(meta.resendCooldownSeconds) || 60;

      setOtp('');
      setResetCooldownSeconds(0);
      setOtpExpiresInSeconds(ttlMinutes * 60);
      setResendCooldownSeconds(cooldown);
      toast.info('Reset code refreshed. Check your inbox.');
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
        'Unable to resend reset code right now. Please try again.'
      );
      setFormError(message);
    } finally {
      isResendingRef.current = false;
      if (isMountedRef.current) {
        setIsResending(false);
      }
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingRef.current || resetCooldownSeconds > 0) return;

    setFormError('');
    const errors = {};

    if (!/^\d{6}$/.test(normalizedOtp)) {
      errors.otp = 'Please enter the 6-digit verification code from your email.';
    }
    const passwordErr = validateStrongPassword(newPassword);
    if (passwordErr) {
      errors.newPassword = passwordErr;
    }
    if (!confirmPassword || confirmPassword !== newPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      await resetPassword({
        email: normalizedEmail,
        otp: normalizedOtp,
        newPassword,
      });

      if (!isMountedRef.current) return;

      setFieldErrors({});
      setStage('done');
      toast.success('Password updated successfully.');
    } catch (error) {
      if (!isMountedRef.current) return;
      if (isRateLimitError(error)) {
        const waitSeconds = extractRetryAfterSeconds(error);
        if (waitSeconds) {
          setResetCooldownSeconds(waitSeconds);
          setFormError(getRateLimitMessage(error, 'reset your password'));
        } else {
          setFormError(
            extractApiErrorMessage(
              error,
              'Too many incorrect verification attempts. Please request a new reset code.'
            )
          );
        }
        return;
      }
      const message = extractApiErrorMessage(
        error,
        'Unable to update password. Please check your verification code.'
      );
      setFormError(message);
    } finally {
      isSubmittingRef.current = false;
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  const stageIndex = stage === 'identify' ? 0 : stage === 'reset' ? 1 : 2;

  const recoverySteps = [
    {
      num: '01',
      title: 'Identify Account',
      desc: 'Enter your registered email address',
    },
    {
      num: '02',
      title: 'Verify 6-Digit Code',
      desc: 'Confirm ownership via time-limited email OTP',
    },
    {
      num: '03',
      title: 'Set New Credential',
      desc: 'Replace your password with a strong key',
    },
  ];

  const leftPanel = (
    <div className="flex flex-col justify-between gap-4 h-full">
      <div className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-5 shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]">
        <p className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] mb-3.5">
          CREDENTIAL RECOVERY PROTOCOL
        </p>

        <ol className="space-y-0">
          {recoverySteps.map((step, index) => {
            const isCompleted = index < stageIndex || stage === 'done';
            const isActive = index === stageIndex && stage !== 'done';
            const isLast = index === recoverySteps.length - 1;

            return (
              <li key={step.num} className="relative flex gap-3.5 pb-4 last:pb-0">
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className={`absolute left-[15px] top-8 bottom-0 w-px transition-colors ${
                      isCompleted
                        ? 'bg-[#059669]/45 dark:bg-[#34D399]/45'
                        : 'bg-[#E2E5F0] dark:bg-[#23293D]'
                    }`}
                  />
                )}

                <div
                  aria-hidden="true"
                  className={`relative z-10 w-8 h-8 rounded-lg border flex items-center justify-center font-mono font-bold text-xs shrink-0 transition-colors ${
                    isCompleted
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/35 text-[#059669] dark:text-[#34D399]'
                      : isActive
                        ? 'bg-[#FFF1EB] dark:bg-[#F5B69E]/15 border-[#F5B69E] dark:border-[#F5B69E]/45 text-[#8C3F24] dark:text-[#F5B69E]'
                        : 'bg-[#EEF0F8] dark:bg-[#1B2032] border-[#E2E5F0] dark:border-[#23293D] text-[#6E748F] dark:text-[#7A819E]'
                  }`}
                >
                  {step.num}
                </div>

                <div className="min-w-0 pt-0.5">
                  <p
                    className={`font-display font-bold text-sm sm:text-base tracking-tight transition-colors ${
                      isCompleted
                        ? 'text-[#059669] dark:text-[#34D399]'
                        : isActive
                          ? 'text-[#111322] dark:text-[#F4F6FB]'
                          : 'text-[#4E536B] dark:text-[#A3A9C2]'
                    }`}
                  >
                    {step.title}
                  </p>
                  <p className="font-sans text-xs text-[#6E748F] dark:text-[#7A819E] leading-relaxed mt-0.5">
                    {step.desc}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      <p className="hidden lg:block font-mono text-[11px] text-[#6E748F] dark:text-[#7A819E] tracking-wide">
        TIME-BOUND 6-DIGIT VERIFICATION · ZERO PLAINTEXT SECRETS
      </p>
    </div>
  );

  const mobileCompactSummary = (
    <div className="flex items-center justify-between gap-3 bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl px-3.5 py-2.5">
      <span className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E]">
        RECOVERY STEP {recoverySteps[stageIndex].num} OF 03
      </span>
      <span className="font-sans text-xs font-medium text-[#111322] dark:text-[#F4F6FB] truncate">
        {recoverySteps[stageIndex].title}
      </span>
    </div>
  );

  const getHeaderCopy = () => {
    if (stage === 'reset') {
      return {
        eyebrow: 'STEP 02 OF 03 • VERIFY & REPLACE',
        title: 'Choose a new password.',
        subtitle:
          'Confirm the 6-digit code dispatched to your inbox and set a new credential key.',
      };
    }
    if (stage === 'done') {
      return {
        eyebrow: 'STEP 03 OF 03 • CREDENTIAL UPDATED',
        title: 'Password reset complete.',
        subtitle: 'Your new credential key is active and ready for workspace sign-in.',
      };
    }
    return {
      eyebrow: 'STEP 01 OF 03 • PASSWORD RECOVERY',
      title: 'Reset your password.',
      subtitle:
        'Enter your verified email address to receive a one-time 6-digit password reset code.',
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
      topRightAction={{ to: '/sign-in', label: 'Back to Sign In' }}
      stampLabel="CREDENTIAL RECOVERY"
      footer={
        stage !== 'done' && (
          <p>
            Remembered your credentials?{' '}
            <Link
              to="/sign-in"
              className="font-semibold text-[#2D295E] dark:text-[#8DB9F0] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] rounded"
            >
              Return to sign in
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
        {stage === 'identify' && (
          <motion.form
            key="forgot-stage-identify"
            onSubmit={handleIdentifySubmit}
            noValidate
            {...stageMotion}
            className="space-y-3"
          >
            <div>
              <label
                htmlFor="forgot-email"
                className="font-mono font-semibold text-[11px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block mb-1"
              >
                Registered Email <span className="text-[#8C3F24] dark:text-[#F5B69E]">*</span>
              </label>
              <input
                id="forgot-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                disabled={isSubmitting}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors({});
                  if (formError) setFormError('');
                }}
                placeholder="you@domain.com"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'forgot-email-error' : undefined}
                className={`w-full h-10 rounded-xl px-3.5 text-sm font-sans transition-all outline-none disabled:opacity-60 disabled:cursor-not-allowed ${
                  fieldErrors.email
                    ? 'border border-rose-300 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100 placeholder:text-rose-700/70 focus:ring-2 focus:ring-rose-500/25'
                    : 'bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] text-[#111322] dark:text-[#F4F6FB] placeholder:text-[#6E748F] dark:placeholder:text-[#7A819E] focus:border-[#2D295E] dark:focus:border-[#8DB9F0] focus:ring-2 focus:ring-[#2D295E]/20 dark:focus:ring-[#8DB9F0]/25'
                }`}
              />
              {fieldErrors.email && (
                <p id="forgot-email-error" role="alert" className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting || identifyCooldownSeconds > 0}
              className="w-full min-h-[42px] mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] font-sans font-semibold text-sm px-5 py-2.5 transition-all active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#131724]"
            >
              <span>
                {isSubmitting
                  ? 'Sending Reset Code...'
                  : identifyCooldownSeconds > 0
                    ? `Retry in ${formatCooldownTime(identifyCooldownSeconds)}`
                    : 'Send Reset Code'}
              </span>
              {!isSubmitting && identifyCooldownSeconds <= 0 && (
                <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          </motion.form>
        )}

        {stage === 'reset' && (
          <motion.form
            key="forgot-stage-reset"
            onSubmit={handleResetSubmit}
            noValidate
            {...stageMotion}
            className="space-y-3"
          >
            <div className="rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] px-3.5 py-2 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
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
                  setStage('identify');
                }}
                className="shrink-0 min-h-[40px] sm:min-h-[34px] px-2.5 rounded-lg text-xs font-sans font-semibold text-[#2D295E] dark:text-[#8DB9F0] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
              >
                Change email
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
                onResend={handleResendResetOtp}
                isResending={isResending}
                email={normalizedEmail}
              />
              {fieldErrors.otp && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {fieldErrors.otp}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
              <PasswordField
                id="reset-new-password"
                name="newPassword"
                label="New Password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (fieldErrors.newPassword) setFieldErrors((prev) => ({ ...prev, newPassword: '' }));
                  if (formError) setFormError('');
                }}
                placeholder="Create strong key"
                autoComplete="new-password"
                error={fieldErrors.newPassword}
                disabled={isSubmitting}
                showRules={true}
                required={true}
              />

              <PasswordField
                id="reset-confirm-password"
                name="confirmPassword"
                label="Confirm Password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (fieldErrors.confirmPassword) {
                    setFieldErrors((prev) => ({ ...prev, confirmPassword: '' }));
                  }
                  if (formError) setFormError('');
                }}
                placeholder="Re-enter password"
                autoComplete="new-password"
                error={fieldErrors.confirmPassword}
                disabled={isSubmitting}
                showRules={false}
                required={true}
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting || resetCooldownSeconds > 0}
              className="w-full min-h-[42px] mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] font-sans font-semibold text-sm px-5 py-2.5 transition-all active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#131724]"
            >
              <span>
                {isSubmitting
                  ? 'Updating Password...'
                  : resetCooldownSeconds > 0
                    ? `Retry in ${formatCooldownTime(resetCooldownSeconds)}`
                    : 'Update Password'}
              </span>
              {!isSubmitting && resetCooldownSeconds <= 0 && (
                <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          </motion.form>
        )}

        {stage === 'done' && (
          <motion.div
            key="forgot-stage-done"
            {...stageMotion}
            className="space-y-4 pt-1"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30 font-mono font-bold text-[10px] uppercase tracking-widest">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>CREDENTIAL UPDATED</span>
            </div>

            <div className="space-y-1.5">
              <h2 className="font-display font-bold text-lg sm:text-xl text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                Your password has been reset
              </h2>
              <p className="font-sans text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                Your updated password is now active for{' '}
                <span className="font-mono text-xs text-[#111322] dark:text-[#F4F6FB]">
                  {normalizedEmail}
                </span>
                . Sign in to return to your workspace.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                navigate('/sign-in', {
                  state: { resetEmail: normalizedEmail },
                })
              }
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] font-sans font-semibold text-sm px-5 py-2.5 transition-all active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#131724]"
            >
              <span>Sign In With New Password</span>
              <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </AuthEditorialShell>
  );
}
