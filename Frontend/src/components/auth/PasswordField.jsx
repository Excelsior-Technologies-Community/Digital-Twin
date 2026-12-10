import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export default function PasswordField({
  id,
  name = 'password',
  label = 'Password',
  value = '',
  onChange,
  placeholder = 'Enter your password',
  autoComplete = 'current-password',
  error = '',
  disabled = false,
  showRules = false,
  hint = '',
  required = false,
}) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const [isVisible, setIsVisible] = useState(false);

  const hasLength = value.length >= 8 && value.length <= 72;
  const hasMixedCase = /[A-Z]/.test(value) && /[a-z]/.test(value);
  const hasDigit = /\d/.test(value);

  const rules = [
    { key: 'length', label: '8+ chars', met: hasLength },
    { key: 'case', label: 'Upper & lower', met: hasMixedCase },
    { key: 'digit', label: '1 number', met: hasDigit },
  ];

  const metCount = rules.filter((rule) => rule.met).length;
  const missingRulesText = rules
    .filter((rule) => !rule.met)
    .map((rule) => rule.label)
    .join(' · ');
  const shouldShowRules = Boolean(showRules && (value.length > 0 || error));

  const describedByIds = [];
  if (error) describedByIds.push(`${inputId}-error`);
  if (!error && hint) describedByIds.push(`${inputId}-hint`);
  if (shouldShowRules) describedByIds.push(`${inputId}-rules`);

  const getSegmentClass = (index) => {
    if (index >= metCount) {
      return 'bg-[#E2E5F0] dark:bg-[#23293D]';
    }
    if (metCount === 3) {
      return 'bg-emerald-600 dark:bg-emerald-400';
    }
    if (metCount === 2) {
      return 'bg-amber-500 dark:bg-amber-400';
    }
    return 'bg-rose-600 dark:bg-rose-400';
  };

  const getStrengthMeta = () => {
    if (metCount === 3) {
      return {
        label: 'Strong key',
        colorClass: 'text-emerald-700 dark:text-emerald-300',
      };
    }
    if (metCount === 2) {
      return {
        label: 'Almost ready',
        colorClass: 'text-amber-700 dark:text-amber-300',
      };
    }
    return {
      label: 'Weak key',
      colorClass: 'text-rose-700 dark:text-rose-300',
    };
  };

  const strengthMeta = getStrengthMeta();

  return (
    <div>
      <label
        htmlFor={inputId}
        className="font-mono font-semibold text-[11px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block mb-1"
      >
        {label}
        {required && <span className="text-[#8C3F24] dark:text-[#F5B69E] ml-1">*</span>}
      </label>

      <div className="relative">
        <input
          id={inputId}
          name={name}
          type={isVisible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={describedByIds.length > 0 ? describedByIds.join(' ') : undefined}
          className={`w-full h-10 rounded-xl px-3.5 pr-11 text-sm font-sans transition-all outline-none disabled:opacity-60 disabled:cursor-not-allowed ${
            error
              ? 'border border-rose-300 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100 placeholder:text-rose-700/70 dark:placeholder:text-rose-300/70 focus:ring-2 focus:ring-rose-500/25'
              : 'bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] text-[#111322] dark:text-[#F4F6FB] placeholder:text-[#6E748F] dark:placeholder:text-[#7A819E] focus:border-[#2D295E] dark:focus:border-[#8DB9F0] focus:ring-2 focus:ring-[#2D295E]/20 dark:focus:ring-[#8DB9F0]/25'
          }`}
        />

        <button
          type="button"
          onClick={() => setIsVisible((prev) => !prev)}
          disabled={disabled}
          aria-label={isVisible ? 'Hide password' : 'Show password'}
          aria-pressed={isVisible}
          className="absolute right-0.5 top-1/2 -translate-y-1/2 h-10 w-10 sm:h-9 sm:w-9 flex items-center justify-center rounded-lg text-[#4E536B] dark:text-[#A3A9C2] hover:text-[#111322] dark:hover:text-[#F4F6FB] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
        >
          {isVisible ? (
            <EyeOff className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Eye className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
      </div>

      {shouldShowRules && (
        <div id={`${inputId}-rules`} className="mt-1.5 space-y-1">
          <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
            {[0, 1, 2].map((segmentIndex) => (
              <div
                key={segmentIndex}
                className={`h-1 rounded-full transition-colors duration-200 ${getSegmentClass(segmentIndex)}`}
              />
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] font-sans leading-tight">
            <span className={`font-semibold shrink-0 ${strengthMeta.colorClass}`}>
              {strengthMeta.label}
            </span>
            <span className="text-[#6E748F] dark:text-[#7A819E] truncate">
              {metCount === 3 ? '8+ chars · upper & lower · 1 number' : `Needs: ${missingRulesText}`}
            </span>
          </div>
        </div>
      )}

      {error ? (
        <p
          id={`${inputId}-error`}
          role="alert"
          aria-live="assertive"
          className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300"
        >
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${inputId}-hint`} className="mt-1 text-xs text-[#6E748F] dark:text-[#7A819E]">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
