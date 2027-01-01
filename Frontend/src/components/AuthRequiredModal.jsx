import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Check, X } from 'lucide-react';
import BrandLogo from './BrandLogo';
import GoogleAuthButton from './auth/GoogleAuthButton';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useToast } from '../context/ToastContext';
import { getSafeInternalRedirect } from '../utils/safeRedirect';

const FEATURE_ITEMS = [
  'Verified Resume',
  '24/7 Recruiter Chat',
  'Private Analytics',
];

export default function AuthRequiredModal({
  isOpen,
  onClose,
  title = 'Access your Studio',
  description = 'Sign in to upload and analyze your resume.',
  redirectTo,
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const dialogRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  const [googleError, setGoogleError] = useState('');
  const [googleCooldownSeconds, setGoogleCooldownSeconds] = useState(0);

  const handleClose = () => {
    setGoogleError('');
    onClose?.();
  };

  useFocusTrap(isOpen, dialogRef, handleClose);

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (googleCooldownSeconds <= 0) return undefined;
    const intervalId = setInterval(() => {
      setGoogleCooldownSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(intervalId);
  }, [googleCooldownSeconds]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const currentPath = `${location.pathname}${location.search}`;
  const safeRedirectTo = getSafeInternalRedirect(redirectTo ?? currentPath);
  const linkState = safeRedirectTo ? { from: safeRedirectTo } : undefined;

  return createPortal(
    <div
      className="dt-auth-modal-portal dt-auth-modal-backdrop fixed inset-0 z-[9990] bg-[#0B0E17]/60 backdrop-blur-[6px] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="animate-dtModalEnter relative w-[92vw] max-w-[800px] sm:min-h-[480px] p-0 bg-transparent rounded-[20px] border-0 overflow-hidden shadow-[0_24px_64px_-16px_rgba(17,19,34,0.32)] dark:shadow-[0_28px_72px_-16px_rgba(0,0,0,0.8)] flex flex-col sm:flex-row sm:items-stretch text-[#111322] dark:text-[#F4F6FB]"
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close dialog"
          className="absolute top-4 right-4 z-20 h-9 w-9 rounded-xl flex items-center justify-center text-[#6E748F] dark:text-[#A3A9C2] hover:bg-[#F1F3F9] dark:hover:bg-[#1B2032] hover:text-[#111322] dark:hover:text-[#F4F6FB] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
        >
          <X className="w-4 h-4" strokeWidth={1.85} aria-hidden="true" />
        </button>

        <div className="hidden sm:flex sm:w-[46%] m-0 border-0 sm:rounded-l-[20px] bg-[#231F4E] dark:bg-[#1E1B4B] p-9 lg:p-10 flex-col justify-between gap-8">
          <div className="space-y-7">
            <div className="flex items-center gap-3">
              <BrandLogo className="w-9 h-9 shrink-0" />
              <div className="min-w-0">
                <p className="font-display text-[16px] font-bold leading-none text-white tracking-tight truncate">
                  Digital Twin
                </p>
                <p className="text-[10px] font-semibold tracking-[0.16em] text-[#C7D2FE] uppercase mt-1">
                  Creator Studio
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-white/15 p-5 shadow-[0_14px_34px_-12px_rgba(9,10,24,0.4)]">
              <p className="font-display text-[15px] font-bold text-[#0F172A] leading-tight">
                Live AI Proxy
              </p>
              <p className="font-sans text-[13px] text-[#475569] leading-snug mt-1">
                Grounded responses from resume
              </p>

              <div className="my-4 border-t border-[#E2E8F0]" />

              <ul className="space-y-2.5">
                {FEATURE_ITEMS.map((label) => (
                  <li
                    key={label}
                    className="flex items-center gap-2.5 text-[13px] font-sans font-medium text-[#0F172A] leading-snug"
                  >
                    <Check
                      className="w-4 h-4 text-[#2D295E] shrink-0"
                      strokeWidth={2.25}
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div>
            <p className="font-display text-[22px] font-semibold text-white leading-tight tracking-tight">
              Build your presence.
            </p>
            <p className="text-[13.5px] text-[#CBD5E1] leading-relaxed mt-2">
              Your Twin works 24/7, safely backed by your verified account.
            </p>
          </div>
        </div>

        <div className="w-full sm:w-[54%] m-0 p-7 sm:p-9 lg:p-10 bg-white dark:bg-[#131724] rounded-[20px] sm:rounded-l-none sm:rounded-r-[20px] border border-[#E2E5F0] dark:border-[#23293D] sm:border-l-0 flex flex-col justify-center">
          <div className="text-[11px] font-semibold tracking-[0.12em] text-[#6E748F] dark:text-[#A3A9C2] uppercase mb-2.5 flex items-center gap-2 pr-10">
            <BrandLogo className="w-5 h-5 rounded-[6px]" />
            <span>Digital Twin</span>
          </div>

          <h2
            id={titleId}
            className="font-display text-[24px] sm:text-[26px] font-bold text-[#111322] dark:text-[#F4F6FB] tracking-[-0.02em] leading-tight pr-8"
          >
            {title}
          </h2>

          <p
            id={descriptionId}
            className="font-sans text-[14px] text-[#4E536B] dark:text-[#A3A9C2] mt-2 leading-relaxed"
          >
            {description}
          </p>

          {googleError && (
            <div
              role="alert"
              aria-live="assertive"
              className="mt-5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300"
            >
              <AlertCircle
                className="w-4 h-4 shrink-0 mt-0.5 text-rose-700 dark:text-rose-300"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <p className="font-medium leading-snug">{googleError}</p>
            </div>
          )}

          <div className="mt-7 space-y-3.5">
            <GoogleAuthButton
              compact={false}
              showDivider={false}
              label="Continue with Google"
              cooldownSeconds={googleCooldownSeconds}
              onSuccess={() => {
                setGoogleError('');
                toast.success('Signed in with Google.');
                handleClose();
                if (safeRedirectTo && safeRedirectTo !== currentPath) {
                  navigate(safeRedirectTo, { replace: true });
                }
              }}
              onError={(message) => setGoogleError(message)}
              onRateLimit={({ message, retryAfterSeconds }) => {
                setGoogleCooldownSeconds(retryAfterSeconds || 60);
                setGoogleError(message);
              }}
            />

            <Link
              to="/sign-in"
              state={linkState}
              className="group w-full h-[46px] sm:h-12 px-5 bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] text-[14px] font-semibold rounded-xl flex items-center justify-center gap-2 transition-all shadow-sm active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#131724]"
            >
              <span>Sign In with Email</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none shrink-0"
                strokeWidth={1.9}
                aria-hidden="true"
              />
            </Link>
          </div>

          <p className="mt-6 text-center text-[13.5px] text-[#4E536B] dark:text-[#A3A9C2]">
            New to Digital Twin?{' '}
            <Link
              to="/sign-up"
              state={linkState}
              className="font-semibold text-[#2D295E] dark:text-[#8DB9F0] hover:underline underline-offset-4 cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
}
