import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, CheckCircle2, ShieldAlert } from 'lucide-react';
import AuthEditorialShell from '../components/auth/AuthEditorialShell';
import PasswordField from '../components/auth/PasswordField';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';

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

  const [email, setEmail] = useState(() => verifiedEmail || resetEmail || '');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [unverifiedEmailTarget, setUnverifiedEmailTarget] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isSubmittingRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Sign In — Digital Twin';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  useEffect(() => {
    if (!isInitializing && isAuthenticated) {
      navigate(location.state?.from || '/digital-twin', { replace: true });
    }
  }, [isInitializing, isAuthenticated, location.state, navigate]);

  const statusNotice = verifiedEmail
    ? 'Your email is verified. Sign in to access your workspace.'
    : resetEmail
      ? 'Password updated. Sign in with your new credentials.'
      : '';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;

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
        location.state?.from || (response?.data?.activeTwinSlug ? '/digital-twin' : '/studio');
      navigate(destination, { replace: true });
    } catch (error) {
      if (!isMountedRef.current) return;
      const responseData = error?.response?.data;
      if (error?.response?.status === 403 && responseData?.requiresVerification) {
        setUnverifiedEmailTarget(responseData.email || normalizedEmail);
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
      <div className="bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] rounded-2xl p-6 shadow-sm shadow-[#1D2B3A]/5 dark:shadow-black/30 space-y-6">
        <p className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#B25B3E] dark:text-[#E07A5F]">
          WORKSPACE ACCESS LEDGER
        </p>

        <blockquote className="font-serif font-bold text-xl xl:text-2xl leading-snug text-[#1D2B3A] dark:text-[#F8FAFC] tracking-tight">
          &ldquo;Your career intelligence, grounded and verifiable.&rdquo;
        </blockquote>

        <div className="divide-y divide-[#E5E1D8] dark:divide-[#334155] border-t border-[#E5E1D8] dark:border-[#334155]">
          {ledgerRows.map((row) => (
            <div key={row.index} className="py-3.5 first:pt-4 last:pb-0 flex flex-col gap-1">
              <span className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8]">
                {row.index}
              </span>
              <span className="font-sans font-medium text-sm text-[#1D2B3A] dark:text-[#F8FAFC]">
                {row.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      <p className="hidden lg:block font-mono text-[11px] text-[#6E6860] dark:text-[#94A3B8] tracking-wide">
        SIGNED SESSION TOKENS • ISOLATED FROM GUEST EDIT KEYS
      </p>
    </div>
  );

  const mobileCompactSummary = (
    <div className="flex items-center justify-between gap-3 bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] rounded-xl px-3.5 py-2.5">
      <span className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#B25B3E] dark:text-[#E07A5F] truncate">
        WORKSPACE ACCESS LEDGER
      </span>
      <span className="font-sans text-xs font-medium text-[#5C5751] dark:text-[#CBD5E1] shrink-0">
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
      topRightAction={{ to: '/sign-up', label: 'Create Account' }}
      stampLabel="WORKSPACE ACCESS"
      footer={
        <p>
          New to Digital Twin?{' '}
          <Link
            to="/sign-up"
            className="font-semibold text-[#B25B3E] dark:text-[#E07A5F] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E] rounded"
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
          className="mb-5 p-3.5 rounded-xl bg-[#047857]/10 dark:bg-[#10B981]/15 border border-[#047857]/25 dark:border-[#10B981]/30 flex items-start gap-2.5 text-xs sm:text-sm text-[#047857] dark:text-[#34D399]"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="font-medium leading-relaxed">{statusNotice}</p>
        </div>
      )}

      {unverifiedEmailTarget && (
        <div
          role="alert"
          aria-live="assertive"
          className="mb-5 p-4 rounded-xl bg-[#B25B3E]/10 dark:bg-[#E07A5F]/15 border border-[#B25B3E]/35 dark:border-[#E07A5F]/40 space-y-3"
        >
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-[#1D2B3A] dark:text-[#F8FAFC]">
            <ShieldAlert
              className="w-4 h-4 shrink-0 mt-0.5 text-[#B25B3E] dark:text-[#E07A5F]"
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
                state: { resumeVerificationEmail: unverifiedEmailTarget },
              })
            }
            className="inline-flex items-center justify-center gap-2 min-h-[44px] w-full sm:w-auto px-4 py-2 rounded-xl bg-[#B25B3E] hover:bg-[#9E4D32] dark:bg-[#E07A5F] dark:hover:bg-[#CA6A4F] text-[#FFFFFF] dark:text-[#0F172A] text-xs font-sans font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
          >
            <span>Verify Email Now</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>
        </div>
      )}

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

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="signin-email"
            className="font-mono font-semibold text-[11px] uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8] block mb-2"
          >
            Email Address <span className="text-[#B25B3E] dark:text-[#E07A5F]">*</span>
          </label>
          <input
            id="signin-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            disabled={isSubmitting}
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
            className={`w-full rounded-xl px-4 py-3 text-sm sm:text-base font-sans transition-all outline-none disabled:opacity-60 disabled:cursor-not-allowed ${
              fieldErrors.email
                ? 'border border-rose-300 dark:border-rose-700 bg-rose-50/90 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100 placeholder:text-rose-700/70 focus:ring-2 focus:ring-rose-500/25'
                : 'bg-[#FCFAF6] dark:bg-[#0F172A]/85 border border-[#E5E1D8] dark:border-[#334155] text-[#1D2B3A] dark:text-[#F8FAFC] placeholder:text-[#6E6860] dark:placeholder:text-[#94A3B8] focus:border-[#B25B3E] dark:focus:border-[#E07A5F] focus:ring-2 focus:ring-[#B25B3E]/20'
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
              className="text-xs font-sans font-semibold text-[#B25B3E] dark:text-[#E07A5F] hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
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
            disabled={isSubmitting}
            showRules={false}
            required={true}
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full min-h-[44px] mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-[#B25B3E] hover:bg-[#9E4D32] dark:bg-[#E07A5F] dark:hover:bg-[#CA6A4F] text-[#FFFFFF] dark:text-[#0F172A] font-sans font-semibold text-sm sm:text-base px-5 py-3 transition-all active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
        >
          <span>{isSubmitting ? 'Signing In...' : 'Sign In'}</span>
          {!isSubmitting && <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
        </button>
      </form>
    </AuthEditorialShell>
  );
}
