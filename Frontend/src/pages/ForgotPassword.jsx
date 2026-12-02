import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, ArrowRight, CheckCircle2, Mail } from 'lucide-react';
import AuthEditorialShell from '../components/auth/AuthEditorialShell';
import OtpInputGrid from '../components/auth/OtpInputGrid';
import PasswordField from '../components/auth/PasswordField';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';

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

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Reset Password — Digital Twin';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  useEffect(() => {
    if (stage !== 'reset') return undefined;

    const intervalId = setInterval(() => {
      setOtpExpiresInSeconds((prev) => (prev > 0 ? prev - 1 : 0));
      setResendCooldownSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(intervalId);
  }, [stage]);

  const normalizedEmail = email.trim().toLowerCase();
  const normalizedOtp = otp.replace(/\D/g, '').slice(0, 6);

  const handleIdentifySubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;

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
      if (error?.response?.status === 429 && error?.response?.data?.retryAfterSeconds) {
        setResendCooldownSeconds(Number(error.response.data.retryAfterSeconds));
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
      setOtpExpiresInSeconds(ttlMinutes * 60);
      setResendCooldownSeconds(cooldown);
      toast.info('Reset code refreshed. Check your inbox.');
    } catch (error) {
      if (!isMountedRef.current) return;
      if (error?.response?.status === 429 && error?.response?.data?.retryAfterSeconds) {
        setResendCooldownSeconds(Number(error.response.data.retryAfterSeconds));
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
    if (isSubmittingRef.current) return;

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
    <div className="flex flex-col justify-between gap-8 h-full">
      <div className="bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] rounded-2xl p-6 shadow-sm shadow-[#1D2B3A]/5 dark:shadow-black/30">
        <p className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8] mb-5">
          CREDENTIAL RECOVERY PROTOCOL
        </p>

        <ol className="space-y-0">
          {recoverySteps.map((step, index) => {
            const isCompleted = index < stageIndex || stage === 'done';
            const isActive = index === stageIndex && stage !== 'done';
            const isLast = index === recoverySteps.length - 1;

            return (
              <li key={step.num} className="relative flex gap-4 pb-6 last:pb-0">
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className={`absolute left-[15px] top-8 bottom-0 w-px transition-colors ${
                      isCompleted
                        ? 'bg-[#047857]/45 dark:bg-[#10B981]/45'
                        : 'bg-[#E5E1D8] dark:bg-[#334155]'
                    }`}
                  />
                )}

                <div
                  aria-hidden="true"
                  className={`relative z-10 w-8 h-8 rounded-lg border flex items-center justify-center font-mono font-bold text-xs shrink-0 transition-colors ${
                    isCompleted
                      ? 'bg-[#047857]/10 dark:bg-[#10B981]/15 border-[#047857]/40 dark:border-[#10B981]/45 text-[#047857] dark:text-[#34D399]'
                      : isActive
                        ? 'bg-[#B25B3E]/12 dark:bg-[#E07A5F]/15 border-[#B25B3E] dark:border-[#E07A5F] text-[#B25B3E] dark:text-[#E07A5F]'
                        : 'bg-[#F3EFE9] dark:bg-[#0F172A] border-[#E5E1D8] dark:border-[#334155] text-[#6E6860] dark:text-[#94A3B8]'
                  }`}
                >
                  {step.num}
                </div>

                <div className="min-w-0 pt-0.5">
                  <p
                    className={`font-serif font-bold text-sm sm:text-base transition-colors ${
                      isCompleted
                        ? 'text-[#047857] dark:text-[#34D399]'
                        : isActive
                          ? 'text-[#1D2B3A] dark:text-[#F8FAFC]'
                          : 'text-[#5C5751] dark:text-[#CBD5E1]'
                    }`}
                  >
                    {step.title}
                  </p>
                  <p className="text-xs text-[#6E6860] dark:text-[#94A3B8] leading-relaxed mt-0.5">
                    {step.desc}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      <p className="hidden lg:block font-mono text-[11px] text-[#6E6860] dark:text-[#94A3B8] tracking-wide">
        TIME-BOUND 6-DIGIT VERIFICATION • ZERO PLAINTEXT SECRETS
      </p>
    </div>
  );

  const mobileCompactSummary = (
    <div className="flex items-center justify-between gap-3 bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] rounded-xl px-3.5 py-2.5">
      <span className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#B25B3E] dark:text-[#E07A5F]">
        RECOVERY STEP {recoverySteps[stageIndex].num} OF 03
      </span>
      <span className="font-sans text-xs font-medium text-[#1D2B3A] dark:text-[#F8FAFC] truncate">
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
              className="font-semibold text-[#B25B3E] dark:text-[#E07A5F] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E] rounded"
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
          className="mb-5 p-3.5 rounded-xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 flex items-start gap-2.5 text-xs sm:text-sm text-rose-800 dark:text-rose-200"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700 dark:text-rose-300" aria-hidden="true" />
          <p className="font-medium leading-relaxed">{formError}</p>
        </div>
      )}

      <AnimatePresence mode="wait">
        {stage === 'identify' && (
          <motion.form
            key="forgot-stage-identify"
            onSubmit={handleIdentifySubmit}
            noValidate
            {...stageMotion}
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="forgot-email"
                className="font-mono font-semibold text-[11px] uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8] block mb-2"
              >
                Registered Email <span className="text-[#B25B3E] dark:text-[#E07A5F]">*</span>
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
                className={`w-full rounded-xl px-4 py-3 text-sm sm:text-base font-sans transition-all outline-none disabled:opacity-60 disabled:cursor-not-allowed ${
                  fieldErrors.email
                    ? 'border border-rose-300 dark:border-rose-700 bg-rose-50/90 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100 placeholder:text-rose-700/70 focus:ring-2 focus:ring-rose-500/25'
                    : 'bg-[#FCFAF6] dark:bg-[#0F172A]/85 border border-[#E5E1D8] dark:border-[#334155] text-[#1D2B3A] dark:text-[#F8FAFC] placeholder:text-[#6E6860] dark:placeholder:text-[#94A3B8] focus:border-[#B25B3E] dark:focus:border-[#E07A5F] focus:ring-2 focus:ring-[#B25B3E]/20'
                }`}
              />
              {fieldErrors.email && (
                <p id="forgot-email-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[44px] mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-[#B25B3E] hover:bg-[#9E4D32] dark:bg-[#E07A5F] dark:hover:bg-[#CA6A4F] text-[#FFFFFF] dark:text-[#0F172A] font-sans font-semibold text-sm sm:text-base px-5 py-3 transition-all active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
            >
              <span>{isSubmitting ? 'Sending Reset Code...' : 'Send Reset Code'}</span>
              {!isSubmitting && <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
            </button>
          </motion.form>
        )}

        {stage === 'reset' && (
          <motion.form
            key="forgot-stage-reset"
            onSubmit={handleResetSubmit}
            noValidate
            {...stageMotion}
            className="space-y-4"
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
                  setStage('identify');
                }}
                className="shrink-0 min-h-[36px] px-2.5 rounded-lg text-xs font-sans font-semibold text-[#B25B3E] dark:text-[#E07A5F] hover:bg-[#EDE8DF] dark:hover:bg-[#334155] transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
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
                <p role="alert" className="mt-2 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {fieldErrors.otp}
                </p>
              )}
            </div>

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
              placeholder="Create a strong new password"
              autoComplete="new-password"
              error={fieldErrors.newPassword}
              disabled={isSubmitting}
              showRules={true}
              required={true}
            />

            <PasswordField
              id="reset-confirm-password"
              name="confirmPassword"
              label="Confirm New Password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((prev) => ({ ...prev, confirmPassword: '' }));
                }
                if (formError) setFormError('');
              }}
              placeholder="Re-enter your new password"
              autoComplete="new-password"
              error={fieldErrors.confirmPassword}
              disabled={isSubmitting}
              showRules={false}
              required={true}
            />

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[44px] mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#B25B3E] hover:bg-[#9E4D32] dark:bg-[#E07A5F] dark:hover:bg-[#CA6A4F] text-[#FFFFFF] dark:text-[#0F172A] font-sans font-semibold text-sm sm:text-base px-5 py-3 transition-all active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
            >
              <span>{isSubmitting ? 'Updating Password...' : 'Update Password'}</span>
              {!isSubmitting && <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
            </button>
          </motion.form>
        )}

        {stage === 'done' && (
          <motion.div
            key="forgot-stage-done"
            {...stageMotion}
            className="bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] rounded-2xl p-6 space-y-5 shadow-sm shadow-[#1D2B3A]/5 dark:shadow-black/30"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#047857]/10 dark:bg-[#10B981]/15 border border-[#047857]/25 dark:border-[#10B981]/30 text-[#047857] dark:text-[#34D399] font-mono font-bold text-[10px] uppercase tracking-widest">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>CREDENTIAL UPDATED</span>
            </div>

            <div className="space-y-2">
              <h2 className="font-serif font-bold text-xl text-[#1D2B3A] dark:text-[#F8FAFC]">
                Your password has been reset
              </h2>
              <p className="text-sm text-[#5C5751] dark:text-[#CBD5E1] leading-relaxed">
                Your updated password is now active for{' '}
                <span className="font-mono text-xs text-[#1D2B3A] dark:text-[#F8FAFC]">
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
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#B25B3E] hover:bg-[#9E4D32] dark:bg-[#E07A5F] dark:hover:bg-[#CA6A4F] text-[#FFFFFF] dark:text-[#0F172A] font-sans font-semibold text-sm sm:text-base px-5 py-3 transition-all active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
            >
              <span>Sign In With New Password</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </AuthEditorialShell>
  );
}
