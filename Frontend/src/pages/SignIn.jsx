import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, CheckCircle2, ShieldAlert } from 'lucide-react';
import AuthEditorialShell from '../components/auth/AuthEditorialShell';
import GoogleAuthButton from '../components/auth/GoogleAuthButton';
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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const extractApiErrorMessage = (error, fallback) =>
  error?.response?.data?.message ||
  error?.response?.data?.error ||
  (error?.code === 'ECONNABORTED' ? 'Request timed out. Please try again.' : fallback);

export default function SignIn() {
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { isAuthenticated, isInitializing, loginUser } = useAuth();

  const verifiedEmail =
    typeof location.state?.verifiedEmail === 'string' ? location.state.verifiedEmail.trim() : '';
  const resetEmail =
    typeof location.state?.resetEmail === 'string' ? location.state.resetEmail.trim() : '';
  const redirectTarget = getSafeInternalRedirect(location.state?.from);
  const redirectState = redirectTarget ? { from: redirectTarget } : undefined;

  const [email, setEmail] = useState(() => verifiedEmail || resetEmail || '');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [unverifiedEmailTarget, setUnverifiedEmailTarget] = useState('');
  const [loginCooldownSeconds, setLoginCooldownSeconds] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleBusy, setIsGoogleBusy] = useState(false);

  const isSubmittingRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useSEO({
    title: 'Sign In — Digital Twin',
    description:
      'Sign in to manage your Digital Twin Command Center, resume archive, and A4 Resume Builder.',
    path: '/sign-in',
    noindex: true,
  });

  useEffect(() => {
    if (!isInitializing && isAuthenticated) {
      navigate(redirectTarget || '/digital-twin', { replace: true });
    }
  }, [isInitializing, isAuthenticated, redirectTarget, navigate]);

  useEffect(() => {
    if (loginCooldownSeconds <= 0) return undefined;

    const intervalId = setInterval(() => {
      setLoginCooldownSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(intervalId);
  }, [loginCooldownSeconds]);

  const statusNotice = verifiedEmail
    ? 'Your email is verified. Sign in to access your workspace.'
    : resetEmail
      ? 'Password updated. Sign in with your new credentials.'
      : '';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingRef.current || isGoogleBusy || loginCooldownSeconds > 0) return;

    setFormError('');
    setUnverifiedEmailTarget('');

    const normalizedEmail = email.trim().toLowerCase();
    const errors = {};
    if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!password || password.length > 72) {
      errors.password = 'Please enter your password.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      const response = await loginUser({
        email: normalizedEmail,
        password,
      });

      if (!isMountedRef.current) return;

      toast.success('Signed in successfully.');
      const destination =
        redirectTarget || (response?.data?.activeTwinSlug ? '/digital-twin' : '/studio');
      navigate(destination, { replace: true });
    } catch (error) {
      if (!isMountedRef.current) return;
      const responseData = error?.response?.data;
      if (error?.response?.status === 403 && responseData?.requiresVerification) {
        setUnverifiedEmailTarget(responseData.email || normalizedEmail);
        return;
      }
      if (isRateLimitError(error)) {
        const waitSeconds = extractRetryAfterSeconds(error) || 60;
        setLoginCooldownSeconds(waitSeconds);
        setFormError(getRateLimitMessage(error, 'sign in again'));
        return;
      }
      const message = extractApiErrorMessage(error, 'Invalid email or password.');
      setFormError(message);
    } finally {
      isSubmittingRef.current = false;
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  const ledgerRows = [
    { index: '01 / IDENTITY', value: 'Email-verified credential' },
    { index: '02 / AUDIT LOG', value: 'Timestamped sign-in records' },
    { index: '03 / WORKSPACE', value: 'Resume Studio, 3D Graph & Twin Chat' },
  ];

  const leftPanel = (
    <div className="flex flex-col justify-between gap-8 h-full">
      <div className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-6 shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)] space-y-6">
        <p className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E]">
          WORKSPACE ACCESS LEDGER
        </p>

        <blockquote className="font-display font-bold text-xl xl:text-2xl leading-snug text-[#111322] dark:text-[#F4F6FB] tracking-tight">
          &ldquo;Your career intelligence, grounded and verifiable.&rdquo;
        </blockquote>

        <div className="divide-y divide-[#E2E5F0] dark:divide-[#23293D] border-t border-[#E2E5F0] dark:border-[#23293D]">
          {ledgerRows.map((row) => (
            <div key={row.index} className="py-3.5 first:pt-4 last:pb-0 flex flex-col gap-1">
              <span className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E]">
                {row.index}
              </span>
              <span className="font-sans font-medium text-sm text-[#111322] dark:text-[#F4F6FB]">
                {row.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      <p className="hidden lg:block font-mono text-[11px] text-[#6E748F] dark:text-[#7A819E] tracking-wide">
        SIGNED SESSION TOKENS · ISOLATED FROM GUEST EDIT KEYS
      </p>
    </div>
  );

  const mobileCompactSummary = (
    <div className="flex items-center justify-between gap-3 bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl px-3.5 py-2.5">
      <span className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E] truncate">
        WORKSPACE ACCESS LEDGER
      </span>
      <span className="font-sans text-xs font-medium text-[#4E536B] dark:text-[#A3A9C2] shrink-0">
        Verified Sign In
      </span>
    </div>
  );

  return (
    <AuthEditorialShell
      eyebrow="CANDIDATE SIGN IN"
      title="Return to your studio."
      subtitle="Access your owned Digital Twin, Resume Builder, and recruiter conversation analytics."
      leftPanel={leftPanel}
      mobileCompactSummary={mobileCompactSummary}
      topRightAction={{ to: '/sign-up', label: 'Create Account', state: redirectState }}
      stampLabel="WORKSPACE ACCESS"
      footer={
        <p>
          New to Digital Twin?{' '}
          <Link
            to="/sign-up"
            state={redirectState}
            className="font-semibold text-[#2D295E] dark:text-[#8DB9F0] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] rounded"
          >
            Create your account
          </Link>
        </p>
      }
    >
      {statusNotice && !unverifiedEmailTarget && !formError && (
        <div
          role="status"
          aria-live="polite"
          className="mb-5 p-3.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30 flex items-start gap-2.5 text-xs sm:text-sm"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
          <p className="font-medium leading-relaxed">{statusNotice}</p>
        </div>
      )}

      {unverifiedEmailTarget && (
        <div
          role="alert"
          aria-live="assertive"
          className="mb-5 p-4 rounded-xl bg-[#FFF1EB] dark:bg-[#F5B69E]/15 border border-[#F5B69E] dark:border-[#F5B69E]/30 space-y-3"
        >
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-[#111322] dark:text-[#F4F6FB]">
            <ShieldAlert
              className="w-4 h-4 shrink-0 mt-0.5 text-[#8C3F24] dark:text-[#F5B69E]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <p className="font-medium leading-relaxed">
              Email verification for <span className="font-mono text-xs">{unverifiedEmailTarget}</span> is still pending. Confirm your 6-digit OTP to activate sign in.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              navigate('/sign-up', {
                state: {
                  resumeVerificationEmail: unverifiedEmailTarget,
                  ...(redirectTarget ? { from: redirectTarget } : {}),
                },
              })
            }
            className="inline-flex items-center justify-center gap-2 min-h-[44px] w-full sm:w-auto px-4 py-2 rounded-xl bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] text-xs font-sans font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
          >
            <span>Verify Email Now</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          aria-live="assertive"
          className="mb-5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 flex items-start gap-2.5 text-xs sm:text-sm text-rose-700 dark:text-rose-300"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700 dark:text-rose-300" strokeWidth={1.75} aria-hidden="true" />
          <p className="font-medium leading-relaxed">{formError}</p>
        </div>
      )}

      <GoogleAuthButton
        label="Continue with Google"
        disabled={isSubmitting}
        cooldownSeconds={loginCooldownSeconds}
        onBusyChange={setIsGoogleBusy}
        onSuccess={(result) => {
          setFormError('');
          setUnverifiedEmailTarget('');
          setFieldErrors({});
          toast.success('Signed in with Google.');
          const destination =
            redirectTarget || (result?.activeTwinSlug ? '/digital-twin' : '/studio');
          navigate(destination, { replace: true });
        }}
        onError={(message) => {
          setFormError(message);
          if (message) {
            setUnverifiedEmailTarget('');
          }
        }}
        onRateLimit={({ message, retryAfterSeconds }) => {
          setUnverifiedEmailTarget('');
          setLoginCooldownSeconds(retryAfterSeconds || 60);
          setFormError(message);
        }}
      />

      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        <div>
          <label
            htmlFor="signin-email"
            className="font-mono font-semibold text-[11px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block mb-1.5"
          >
            Email Address <span className="text-[#8C3F24] dark:text-[#F5B69E]">*</span>
          </label>
          <input
            id="signin-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            disabled={isSubmitting || isGoogleBusy}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
              if (formError) setFormError('');
              if (unverifiedEmailTarget) setUnverifiedEmailTarget('');
            }}
            placeholder="you@domain.com"
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'signin-email-error' : undefined}
            className={`dt-input-sunlight w-full rounded-xl px-4 py-3 text-sm sm:text-base font-sans outline-none disabled:opacity-60 disabled:cursor-not-allowed ${
              fieldErrors.email
                ? 'dt-input-error border border-rose-300 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100 placeholder:text-rose-700/70'
                : 'bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] text-[#111322] dark:text-[#F4F6FB] placeholder:text-[#6E748F] dark:placeholder:text-[#7A819E]'
            }`}
          />
          {fieldErrors.email && (
            <p id="signin-email-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div className="relative">
          <div className="flex justify-end mb-0.5 xs:mb-0 xs:absolute xs:right-0 xs:-top-0.5">
            <Link
              to="/forgot-password"
              className="text-xs font-sans font-semibold text-[#2D295E] dark:text-[#8DB9F0] hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
            >
              Forgot password?
            </Link>
          </div>
          <PasswordField
            id="signin-password"
            name="password"
            label="Password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: '' }));
              if (formError) setFormError('');
            }}
            placeholder="Enter your password"
            autoComplete="current-password"
            error={fieldErrors.password}
            disabled={isSubmitting || isGoogleBusy}
            showRules={false}
            required={true}
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting || isGoogleBusy || loginCooldownSeconds > 0}
          className="w-full min-h-[44px] mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] font-sans font-semibold text-sm sm:text-base px-5 py-2.5 transition-all active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#0B0E17]"
        >
          <span>
            {isSubmitting
              ? 'Signing In...'
              : loginCooldownSeconds > 0
                ? `Wait ${formatCooldownTime(loginCooldownSeconds)}`
                : 'Sign In'}
          </span>
          {!isSubmitting && loginCooldownSeconds <= 0 && (
            <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
      </form>
    </AuthEditorialShell>
  );
}
