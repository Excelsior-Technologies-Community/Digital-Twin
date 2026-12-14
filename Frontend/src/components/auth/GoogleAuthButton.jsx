import { useEffect, useRef, useState } from 'react';
import { useGoogleLogin } from '@react-oauth/google';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import {
  extractRetryAfterSeconds,
  getRateLimitMessage,
  isRateLimitError,
} from '../../utils/rateLimit';

const googleClientId = String(import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();

const extractGoogleErrorMessage = (error, fallback) =>
  error?.response?.data?.message ||
  error?.response?.data?.error ||
  (error?.code === 'ECONNABORTED'
    ? 'Request timed out. Please try again.'
    : error?.message || fallback);

function GoogleBrandMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function GoogleAuthButtonFrame({
  label,
  disabled,
  cooldownSeconds,
  isWorking,
  showDivider,
  dividerLabel,
  compact,
  onClick,
}) {
  const isBlocked = Boolean(disabled || isWorking || cooldownSeconds > 0);
  const buttonText = isWorking
    ? 'Connecting to Google...'
    : cooldownSeconds > 0
      ? `Try again in ${cooldownSeconds}s`
      : label;

  return (
    <div>
      <button
        type="button"
        onClick={onClick}
        disabled={isBlocked}
        className={`w-full ${
          compact ? 'min-h-[42px] py-2' : 'min-h-[44px] py-2.5'
        } px-4 inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#FFFFFF] dark:bg-[#1B2032] hover:bg-[#F7F8FC] dark:hover:bg-[#23293D] border border-[#CFD4E6] dark:border-[#323A54] text-sm font-sans font-semibold text-[#111322] dark:text-[#F4F6FB] transition-colors active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]`}
      >
        {isWorking ? (
          <Loader2
            className="w-4 h-4 animate-spin motion-reduce:animate-none shrink-0 text-[#2D295E] dark:text-[#8DB9F0]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        ) : (
          <GoogleBrandMark />
        )}
        <span>{buttonText}</span>
      </button>

      {showDivider && (
        <div className={`flex items-center gap-3 ${compact ? 'my-3' : 'my-3.5'}`}>
          <span aria-hidden="true" className="h-px flex-1 bg-[#E2E5F0] dark:bg-[#23293D]" />
          <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#6E748F] dark:text-[#7A819E] whitespace-nowrap">
            {dividerLabel}
          </span>
          <span aria-hidden="true" className="h-px flex-1 bg-[#E2E5F0] dark:bg-[#23293D]" />
        </div>
      )}
    </div>
  );
}

function GoogleAuthInteractiveButton({
  label,
  disabled,
  cooldownSeconds,
  onSuccess,
  onError,
  onRateLimit,
  onBusyChange,
  showDivider,
  dividerLabel,
  compact,
}) {
  const { loginWithGoogle } = useAuth();
  const [isWorking, setIsWorking] = useState(false);

  const isWorkingRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const releaseBusy = () => {
    isWorkingRef.current = false;
    if (isMountedRef.current) {
      setIsWorking(false);
    }
    onBusyChange?.(false);
  };

  const triggerGoogleLogin = useGoogleLogin({
    flow: 'auth-code',
    onSuccess: async (codeResponse) => {
      if (!codeResponse?.code) {
        releaseBusy();
        onError?.('Google authorization did not return a valid code. Please try again.');
        return;
      }

      try {
        const result = await loginWithGoogle(codeResponse.code);
        if (!isMountedRef.current) return;
        onSuccess?.(result);
      } catch (err) {
        if (!isMountedRef.current) return;
        if (isRateLimitError(err)) {
          const retryAfterSeconds = extractRetryAfterSeconds(err) || 60;
          const message = getRateLimitMessage(err, 'sign in again');
          onRateLimit?.({ message, retryAfterSeconds });
        } else {
          onError?.(extractGoogleErrorMessage(err, 'Google Sign-In failed. Please try again.'));
        }
      } finally {
        releaseBusy();
      }
    },
    onError: () => {
      releaseBusy();
      onError?.('Google Sign-In failed. Please try again.');
    },
    onNonOAuthError: (nonOAuthError) => {
      releaseBusy();
      if (nonOAuthError?.type === 'popup_failed_to_open') {
        onError?.('Popup was blocked by your browser. Please allow popups and try again.');
      }
    },
  });

  const handleClick = () => {
    if (disabled || cooldownSeconds > 0 || isWorkingRef.current) return;
    isWorkingRef.current = true;
    setIsWorking(true);
    onBusyChange?.(true);
    onError?.('');
    triggerGoogleLogin();
  };

  return (
    <GoogleAuthButtonFrame
      label={label}
      disabled={disabled}
      cooldownSeconds={cooldownSeconds}
      isWorking={isWorking}
      showDivider={showDivider}
      dividerLabel={dividerLabel}
      compact={compact}
      onClick={handleClick}
    />
  );
}

export function GoogleAuthButton({
  label = 'Continue with Google',
  disabled = false,
  cooldownSeconds = 0,
  onSuccess,
  onError,
  onRateLimit,
  onBusyChange,
  showDivider = true,
  dividerLabel = 'or continue with email',
  compact = false,
}) {
  if (!googleClientId) {
    return (
      <GoogleAuthButtonFrame
        label={label}
        disabled={disabled}
        cooldownSeconds={cooldownSeconds}
        isWorking={false}
        showDivider={showDivider}
        dividerLabel={dividerLabel}
        compact={compact}
        onClick={() => {
          if (disabled || cooldownSeconds > 0) return;
          onError?.(
            'Google Sign-In is not configured yet. Add VITE_GOOGLE_CLIENT_ID to Frontend/.env.'
          );
        }}
      />
    );
  }

  return (
    <GoogleAuthInteractiveButton
      label={label}
      disabled={disabled}
      cooldownSeconds={cooldownSeconds}
      onSuccess={onSuccess}
      onError={onError}
      onRateLimit={onRateLimit}
      onBusyChange={onBusyChange}
      showDivider={showDivider}
      dividerLabel={dividerLabel}
      compact={compact}
    />
  );
}

export default GoogleAuthButton;
