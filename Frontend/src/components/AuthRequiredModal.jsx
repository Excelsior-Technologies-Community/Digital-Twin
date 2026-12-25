import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Check, X } from 'lucide-react';
import BrandLogo from './BrandLogo';
import GoogleAuthButton from './auth/GoogleAuthButton';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useToast } from '../context/ToastContext';
import { getSafeInternalRedirect } from '../utils/safeRedirect';

const FEATURE_PILLS = [
  {
    label: 'Verified Resume',
    className: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  {
    label: '24/7 Recruiter Chat',
    className: 'bg-violet-500/10 text-violet-700 dark:text-violet-300',
  },
  {
    label: 'Private Analytics',
    className: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
  },
];

const WAVE_BAR_CLASSES = [
  'dt-mini-wave-1',
  'dt-mini-wave-2',
  'dt-mini-wave-3',
  'dt-mini-wave-4',
  'dt-mini-wave-5',
  'dt-mini-wave-6',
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
      className="dt-auth-modal-portal dt-auth-modal-backdrop fixed inset-0 z-[9990] bg-[#0B0E17]/55 backdrop-blur-[6px] flex items-center justify-center p-4"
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
        className="animate-dtModalEnter relative w-full max-w-[540px] bg-white dark:bg-[#131724] rounded-2xl border border-[#E2E5F0] dark:border-[#23293D] overflow-hidden shadow-[0_16px_48px_-12px_rgba(17,19,34,0.16)] dark:shadow-[0_24px_64px_-12px_rgba(0,0,0,0.72)] flex flex-col sm:flex-row text-[#111322] dark:text-[#F4F6FB]"
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close dialog"
          className="absolute top-3.5 right-3.5 z-20 h-7 w-7 rounded-lg flex items-center justify-center text-[#6E748F] dark:text-[#A3A9C2] hover:bg-[#F1F3F9] dark:hover:bg-[#1B2032] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
        >
          <X className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
        </button>

        <div className="hidden sm:flex sm:w-[42%] bg-[#F5F3FF] dark:bg-[#131124] p-5 flex-col justify-between border-r border-[#E2E5F0] dark:border-[#23293D]">
          <div>
            <div className="flex items-center gap-2.5">
              <BrandLogo className="w-8 h-8" />
              <div className="min-w-0">
                <p className="font-display text-[14px] font-bold leading-none text-[#111322] dark:text-[#F4F6FB] tracking-tight truncate">
                  Digital Twin
                </p>
                <p className="text-[9px] font-semibold tracking-[0.14em] text-[#6D28D9] dark:text-[#A78BFA] uppercase mt-0.5">
                  Creator Studio
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-white/80 dark:bg-[#1B1832]/85 border border-[#E2E5F0]/70 dark:border-[#2D2650]/60 p-3.5 shadow-sm mt-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    aria-hidden="true"
                    className="w-7 h-7 rounded-full bg-[#2D295E] dark:bg-[#8DB9F0] text-white dark:text-[#0B0E17] font-display text-[10px] font-bold flex items-center justify-center shrink-0 select-none"
                  >
                    DT
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#111322] dark:text-[#F4F6FB] leading-tight truncate">
                      Live AI Proxy
                    </p>
                    <p className="text-[9.5px] text-[#6E748F] dark:text-[#A3A9C2] leading-tight truncate">
                      Grounded responses
                    </p>
                  </div>
                </div>

                <div
                  aria-hidden="true"
                  className="flex items-end gap-[2.5px] h-5 shrink-0"
                >
                  {WAVE_BAR_CLASSES.map((barClass) => (
                    <span key={barClass} className={`dt-mini-wave-bar ${barClass}`} />
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 mt-3">
                {FEATURE_PILLS.map((pill) => (
                  <span
                    key={pill.label}
                    className={`inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded ${pill.className}`}
                  >
                    <Check className="w-2.5 h-2.5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                    <span>{pill.label}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-auto pt-5">
            <p className="font-display text-[16px] font-semibold text-[#111322] dark:text-[#F4F6FB] leading-tight tracking-tight">
              Build your presence.
            </p>
            <p className="text-[11.5px] text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed mt-1">
              Your Twin works 24/7, safely backed by your verified account.
            </p>
          </div>
        </div>

        <div className="w-full sm:w-[58%] p-6 flex flex-col justify-center">
          <div className="text-[10px] font-semibold tracking-[0.1em] text-[#6E748F] dark:text-[#A3A9C2] uppercase mb-1.5 flex items-center gap-1.5 pr-8">
            <BrandLogo className="w-4 h-4 rounded-[5px]" />
            <span>Digital Twin</span>
          </div>

          <h2
            id={titleId}
            className="font-display text-[19px] font-bold text-[#111322] dark:text-[#F4F6FB] tracking-[-0.015em] leading-snug pr-8"
          >
            {title}
          </h2>

          <p
            id={descriptionId}
            className="font-sans text-[12.5px] text-[#4E536B] dark:text-[#A3A9C2] mt-1 leading-relaxed"
          >
            {description}
          </p>

          {googleError && (
            <div
              role="alert"
              aria-live="assertive"
              className="mt-4 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300"
            >
              <AlertCircle
                className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-700 dark:text-rose-300"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <p className="font-medium leading-snug">{googleError}</p>
            </div>
          )}

          <div className="mt-5">
            <GoogleAuthButton
              compact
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
              className="group w-full h-10 px-4 mt-3 bg-[#2D295E] hover:bg-[#231F4B] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A5C8F5] dark:text-[#0B0E17] text-[13.5px] font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-sm active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#131724]"
            >
              <span>Sign In with Email</span>
              <ArrowRight
                className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none shrink-0"
                strokeWidth={1.9}
                aria-hidden="true"
              />
            </Link>
          </div>

          <p className="mt-4 text-center text-[12.5px] text-[#4E536B] dark:text-[#A3A9C2]">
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
