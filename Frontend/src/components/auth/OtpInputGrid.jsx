import { useRef } from 'react';
import { RefreshCw } from 'lucide-react';

const formatSecondsToClock = (totalSeconds) => {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export default function OtpInputGrid({
  value = '',
  onChange,
  disabled = false,
  hasError = false, 
  expiresInSeconds,
  resendCooldownSeconds = 0,
  onResend,
  isResending = false,
  email = '',
}) {
  const inputRefs = useRef([]);

  const normalizedDigits = String(value || '').replace(/\D/g, '').slice(0, 6);
  const slots = Array.from({ length: 6 }, (_, index) => normalizedDigits[index] || '');
  const isComplete = normalizedDigits.length === 6;

  const focusSlot = (index) => {
    const target = inputRefs.current[index];
    if (target && typeof target.focus === 'function') {
      target.focus();
      if (typeof target.select === 'function') {
        target.select();
      }
    }
  };

  const applyDigitsFromPaste = (startIndex, pastedText) => {
    const cleaned = String(pastedText || '').replace(/\D/g, '').slice(0, 6);
    if (!cleaned) return;

    const nextSlots =
      cleaned.length === 6
        ? Array.from({ length: 6 }, (_, i) => cleaned[i] || '')
        : Array.from({ length: 6 }, (_, i) => slots[i] || '');

    if (cleaned.length < 6) {
      for (let offset = 0; offset < cleaned.length && startIndex + offset < 6; offset += 1) {
        nextSlots[startIndex + offset] = cleaned[offset];
      }
    }

    onChange?.(nextSlots.join('').slice(0, 6));
    const focusTarget =
      cleaned.length === 6 ? 5 : Math.min(5, startIndex + cleaned.length - 1);
    focusSlot(focusTarget);
  };

  const handleChange = (index, e) => {
    if (disabled) return;
    const raw = e.target.value;
    const cleaned = raw.replace(/\D/g, '');

    if (cleaned.length > 1) {
      applyDigitsFromPaste(index, cleaned);
      return;
    }

    const nextSlots = [...slots];
    nextSlots[index] = cleaned;
    onChange?.(nextSlots.join('').slice(0, 6));

    if (cleaned && index < 5) {
      focusSlot(index + 1);
    }
  };

  const handleKeyDown = (index, e) => {
    if (disabled) return;

    if (e.key === 'Backspace') {
      e.preventDefault();
      const nextSlots = [...slots];
      if (nextSlots[index]) {
        nextSlots[index] = '';
        onChange?.(nextSlots.join(''));
        return;
      }
      if (index > 0) {
        nextSlots[index - 1] = '';
        onChange?.(nextSlots.join(''));
        focusSlot(index - 1);
      }
      return;
    }

    if (e.key === 'Delete') {
      e.preventDefault();
      if (slots[index]) {
        const nextSlots = [...slots];
        nextSlots[index] = '';
        onChange?.(nextSlots.join(''));
      }
      return;
    }

    if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      focusSlot(index - 1);
      return;
    }

    if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      focusSlot(index + 1);
    }
  };

  const handlePaste = (index, e) => {
    if (disabled) return;
    e.preventDefault();
    const pastedText = e.clipboardData?.getData('text') || '';
    applyDigitsFromPaste(index, pastedText);
  };

  const getTileClassName = () => {
    if (hasError) {
      return 'bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800/60 text-rose-800 dark:text-rose-200 focus:border-rose-600 focus:ring-2 focus:ring-rose-500/20';
    }
    if (isComplete) {
      return 'bg-white dark:bg-[#131724] border border-[#059669] dark:border-[#34D399] text-[#111322] dark:text-[#F4F6FB] focus:border-[#2D295E] dark:focus:border-[#8DB9F0] focus:ring-2 focus:ring-[#2D295E]/20 dark:focus:ring-[#8DB9F0]/25';
    }
    return 'bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] text-[#111322] dark:text-[#F4F6FB] focus:border-[#2D295E] dark:focus:border-[#8DB9F0] focus:ring-2 focus:ring-[#2D295E]/20 dark:focus:ring-[#8DB9F0]/25';
  };

  const cooldownActive = Number(resendCooldownSeconds) > 0;
  const isResendDisabled = disabled || isResending || cooldownActive || typeof onResend !== 'function';

  return (
    <div className="space-y-3">
      <div
        role="group"
        aria-label={email ? `6-digit verification code for ${email}` : '6-digit verification code'}
        className="grid grid-cols-6 gap-2 sm:gap-3"
      >
        {slots.map((digit, index) => (
          <input
            key={index}
            ref={(el) => {
              inputRefs.current[index] = el;
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={1}
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            value={digit}
            disabled={disabled}
            onChange={(e) => handleChange(index, e)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onPaste={(e) => handlePaste(index, e)}
            aria-label={`Verification code digit ${index + 1} of 6`}
            aria-invalid={hasError}
            className={`min-h-[52px] sm:min-h-[58px] w-full rounded-xl font-mono text-xl sm:text-2xl font-semibold text-center tabular-nums transition-all outline-none disabled:opacity-60 disabled:cursor-not-allowed ${getTileClassName()}`}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
        <div className="font-mono text-[#4E536B] dark:text-[#A3A9C2]">
          {typeof expiresInSeconds === 'number' ? (
            expiresInSeconds > 0 ? (
              <span>Code expires in {formatSecondsToClock(expiresInSeconds)}</span>
            ) : (
              <span role="status" className="text-rose-700 dark:text-rose-300 font-medium">
                Code expired &mdash; request a new one
              </span>
            )
          ) : (
            <span>Enter the 6-digit code sent to your inbox</span>
          )}
        </div>

        <button
          type="button"
          onClick={onResend}
          disabled={isResendDisabled}
          className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-lg font-sans font-semibold text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
            isResendDisabled
              ? 'text-[#6E748F] dark:text-[#7A819E] cursor-not-allowed opacity-75'
              : 'text-[#2D295E] dark:text-[#8DB9F0] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] cursor-pointer'
          }`}
        >
          <RefreshCw
            strokeWidth={1.75}
            className={`w-3.5 h-3.5 shrink-0 ${isResending ? 'animate-spin motion-reduce:animate-none' : ''}`}
            aria-hidden="true"
          />
          <span>
            {isResending
              ? 'Sending...'
              : cooldownActive
                ? `Resend in ${Math.ceil(resendCooldownSeconds)}s`
                : 'Resend code'}
          </span>
        </button>
      </div>
    </div>
  );
}
