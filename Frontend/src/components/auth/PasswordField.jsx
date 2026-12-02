import { useId, useState } from 'react';
import { Eye, EyeOff, Check } from 'lucide-react';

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
    { key: 'length', label: '8+ characters', met: hasLength },
    { key: 'case', label: 'Upper & lowercase', met: hasMixedCase },
    { key: 'digit', label: 'At least 1 number', met: hasDigit },
  ];

  const metCount = rules.filter((rule) => rule.met).length;
  const shouldShowRules = Boolean(showRules && (value.length > 0 || error));

  const describedByIds = [];
  if (error) describedByIds.push(`${inputId}-error`);
  if (!error && hint) describedByIds.push(`${inputId}-hint`);
  if (shouldShowRules) describedByIds.push(`${inputId}-rules`);

  const getSegmentClass = (index) => {
    if (index >= metCount) {
      return 'bg-[#E5E1D8] dark:bg-[#334155]';
    }
    if (metCount === 3) {
      return 'bg-[#047857] dark:bg-[#10B981]';
    }
    return 'bg-[#B25B3E] dark:bg-[#E07A5F]';
  };

  return (
    <div>
      <label
        htmlFor={inputId}
        className="font-mono font-semibold text-[11px] uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8] block mb-2"
      >
        {label}
        {required && <span className="text-[#B25B3E] dark:text-[#E07A5F] ml-1">*</span>}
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
          className={`w-full rounded-xl px-4 py-3 pr-12 text-sm sm:text-base font-sans transition-all outline-none disabled:opacity-60 disabled:cursor-not-allowed ${
            error
              ? 'border border-rose-300 dark:border-rose-700 bg-rose-50/90 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100 placeholder:text-rose-700/70 dark:placeholder:text-rose-300/70 focus:ring-2 focus:ring-rose-500/25'
              : 'bg-[#FCFAF6] dark:bg-[#0F172A]/85 border border-[#E5E1D8] dark:border-[#334155] text-[#1D2B3A] dark:text-[#F8FAFC] placeholder:text-[#6E6860] dark:placeholder:text-[#94A3B8] focus:border-[#B25B3E] dark:focus:border-[#E07A5F] focus:ring-2 focus:ring-[#B25B3E]/20'
          }`}
        />

        <button
          type="button"
          onClick={() => setIsVisible((prev) => !prev)}
          disabled={disabled}
          aria-label={isVisible ? 'Hide password' : 'Show password'}
          aria-pressed={isVisible}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#5C5751] dark:text-[#94A3B8] hover:text-[#1D2B3A] dark:hover:text-[#F8FAFC] hover:bg-[#EDE8DF]/70 dark:hover:bg-[#1E293B] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
        >
          {isVisible ? (
            <EyeOff className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Eye className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {shouldShowRules && (
        <div id={`${inputId}-rules`} className="mt-2.5 space-y-2">
          <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
            {[0, 1, 2].map((segmentIndex) => (
              <div
                key={segmentIndex}
                className={`h-1 rounded-full transition-colors duration-200 ${getSegmentClass(segmentIndex)}`}
              />
            ))}
          </div>

          <ul className="grid grid-cols-1 xs:grid-cols-3 gap-1.5 text-[11px] font-sans">
            {rules.map((rule) => (
              <li
                key={rule.key}
                className={`flex items-center gap-1.5 transition-colors duration-150 ${
                  rule.met
                    ? 'text-[#047857] dark:text-[#34D399] font-medium'
                    : 'text-[#6E6860] dark:text-[#94A3B8]'
                }`}
              >
                {rule.met ? (
                  <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                ) : (
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full bg-[#CFC8BC] dark:bg-[#475569] shrink-0 mx-0.5"
                  />
                )}
                <span>{rule.label}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {error ? (
        <p
          id={`${inputId}-error`}
          role="alert"
          aria-live="assertive"
          className="mt-1.5 text-xs font-medium text-rose-700 dark:text-rose-300"
        >
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${inputId}-hint`} className="mt-1.5 text-xs text-[#6E6860] dark:text-[#94A3B8]">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
