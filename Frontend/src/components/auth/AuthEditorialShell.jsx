import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import ThemeToggle from '../ThemeToggle';

export default function AuthEditorialShell({
  eyebrow,
  title,
  subtitle,
  leftPanel,
  mobileCompactSummary,
  topRightAction,
  footer,
  stampLabel = 'CREDENTIAL ACCESS',
  children,
}) {
  const shouldReduceMotion = useReducedMotion();

  const renderTopRightAction = () => {
    if (!topRightAction) return null;

    if (
      typeof topRightAction === 'object' &&
      topRightAction !== null &&
      !Array.isArray(topRightAction) &&
      typeof topRightAction.to === 'string'
    ) {
      return (
        <Link
          to={topRightAction.to}
          className="inline-flex items-center justify-center min-h-[44px] px-3.5 sm:px-4 rounded-xl border border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#1E293B] hover:bg-[#F3EFE9] dark:hover:bg-[#334155] hover:border-[#D5CFC4] dark:hover:border-[#475569] text-xs sm:text-sm font-sans font-semibold text-[#1D2B3A] dark:text-[#F8FAFC] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
        >
          {topRightAction.label}
        </Link>
      );
    }

    return topRightAction;
  };

  return (
    <div className="min-h-[100dvh] bg-[#F7F4EF] dark:bg-[#0F172A] text-[#1D2B3A] dark:text-[#F8FAFC] flex flex-col font-sans transition-colors duration-300 selection:bg-[#B25B3E] selection:text-[#FCFAF6]">
      <a
        href="#auth-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-[#B25B3E] focus:text-white focus:text-sm focus:font-medium focus:shadow-md"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 border-b border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6]/85 dark:bg-[#0F172A]/85 backdrop-blur-md transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-3">
          <Link
            to="/"
            aria-label="Digital Twin Home"
            className="inline-flex items-center gap-2.5 min-h-[44px] px-1 -ml-1 rounded-xl shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
          >
            <div
              aria-hidden="true"
              className="w-8 h-8 rounded-xl bg-[#1D2B3A] dark:bg-[#B25B3E] text-[#FCFAF6] flex items-center justify-center font-serif font-bold text-xs shadow-xs shrink-0 select-none"
            >
              DT
            </div>
            <span className="font-serif font-semibold text-base sm:text-lg text-[#1D2B3A] dark:text-[#F8FAFC] tracking-tight">
              Digital Twin
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {stampLabel && (
              <div className="hidden md:inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9]/80 dark:bg-[#1E293B]/80 font-mono text-[10px] font-semibold uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8]">
                <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#B25B3E] dark:bg-[#E07A5F]" />
                <span>{stampLabel}</span>
              </div>
            )}

            <ThemeToggle />
            {renderTopRightAction()}
          </div>
        </div>
      </header>

      <main
        id="auth-main-content"
        tabIndex={-1}
        className="flex-1 grid grid-cols-1 lg:grid-cols-12 outline-none"
      >
        {(leftPanel || mobileCompactSummary) && (
          <aside
            aria-label="Account credential preview"
            className="lg:col-span-5 relative border-b lg:border-b-0 lg:border-r border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9]/75 dark:bg-[#1E293B]/40 overflow-hidden flex flex-col justify-between"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 dark:hidden"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(29, 43, 58, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(29, 43, 58, 0.045) 1px, transparent 1px)',
                backgroundSize: '32px 32px',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none hidden dark:block absolute inset-0"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(148, 163, 184, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.06) 1px, transparent 1px)',
                backgroundSize: '32px 32px',
              }}
            />

            {mobileCompactSummary ? (
              <>
                <div className="lg:hidden relative z-10 px-4 py-4 sm:px-6">{mobileCompactSummary}</div>
                <div className="hidden lg:flex relative z-10 flex-1 flex-col justify-between p-10 xl:p-14">
                  {leftPanel}
                </div>
              </>
            ) : (
              <div className="relative z-10 flex-1 flex flex-col justify-between px-5 py-6 sm:px-8 sm:py-8 lg:p-10 xl:p-14">
                {leftPanel}
              </div>
            )}
          </aside>
        )}

        <section
          aria-label={title || 'Authentication form'}
          className={`${
            leftPanel || mobileCompactSummary ? 'lg:col-span-7' : 'lg:col-span-12'
          } px-5 py-8 sm:px-10 sm:py-12 lg:px-14 xl:px-20 flex items-center justify-center bg-[#F7F4EF] dark:bg-[#0F172A] transition-colors duration-300`}
        >
          <motion.div
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            transition={
              shouldReduceMotion
                ? { duration: 0.15 }
                : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
            }
            className="w-full max-w-[460px]"
          >
            {eyebrow && (
              <p className="font-mono font-semibold text-[11px] uppercase tracking-widest text-[#B25B3E] dark:text-[#E07A5F] mb-2.5">
                {eyebrow}
              </p>
            )}

            <h1 className="font-serif font-bold text-2xl sm:text-3xl lg:text-[34px] leading-[1.15] text-[#1D2B3A] dark:text-[#F8FAFC] tracking-tight">
              {title}
            </h1>

            {subtitle && (
              <p className="mt-2.5 text-sm sm:text-[15px] text-[#5C5751] dark:text-[#CBD5E1] leading-relaxed">
                {subtitle}
              </p>
            )}

            <div className="mt-7">{children}</div>

            {footer && (
              <div className="mt-7 pt-5 border-t border-[#E5E1D8] dark:border-[#334155] text-sm text-[#5C5751] dark:text-[#CBD5E1]">
                {footer}
              </div>
            )}
          </motion.div>
        </section>
      </main>
    </div>
  );
}
