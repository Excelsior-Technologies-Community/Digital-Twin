import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import ThemeToggle from '../ThemeToggle';
import BrandLogo from '../BrandLogo';
import InteractiveGridPattern from '../InteractiveGridPattern';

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
          className="inline-flex items-center justify-center min-h-[38px] px-3 sm:px-3.5 rounded-xl border border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-xs sm:text-sm font-sans font-semibold text-[#111322] dark:text-[#F4F6FB] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
        >
          {topRightAction.label}
        </Link>
      );
    }

    return topRightAction;
  };

  return (
    <div className="min-h-[100dvh] bg-[#F7F8FC] dark:bg-[#0B0E17] text-[#111322] dark:text-[#F4F6FB] flex flex-col font-sans transition-colors duration-300 selection:bg-[#8DB9F0]/30 selection:text-[#111322] dark:selection:bg-[#8DB9F0]/30 dark:selection:text-[#F4F6FB]">
      <a
        href="#auth-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-[#2D295E] focus:text-white dark:focus:bg-[#8DB9F0] dark:focus:text-[#0B0E17] focus:text-sm focus:font-medium focus:shadow-md"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 border-b border-[#E2E5F0] dark:border-[#23293D] bg-white/90 dark:bg-[#131724]/90 backdrop-blur-xl transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 h-12 sm:h-[52px] flex items-center justify-between gap-3">
          <Link
            to="/"
            aria-label="Digital Twin Home"
            className="inline-flex items-center gap-2 min-h-[40px] px-1 -ml-1 rounded-xl shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
          >
            <BrandLogo className="w-7 h-7" />
            <span className="font-display font-bold text-sm sm:text-base text-[#111322] dark:text-[#F4F6FB] tracking-tight">
              Digital Twin
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {stampLabel && (
              <div className="hidden md:inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#E2E5F0] dark:border-[#23293D] bg-[#EEF0F8] dark:bg-[#1B2032] font-mono text-[10px] font-semibold uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E]">
                <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#2D295E] dark:bg-[#8DB9F0]" />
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
            className="lg:col-span-5 relative border-b lg:border-b-0 lg:border-r border-[#E2E5F0] dark:border-[#23293D] bg-[#EEF0F8]/70 dark:bg-[#1B2032]/40 overflow-hidden flex flex-col justify-between"
          >
            <InteractiveGridPattern cellSize={32} />

            {mobileCompactSummary ? (
              <>
                <div className="lg:hidden relative z-10 px-4 py-3 sm:px-6">{mobileCompactSummary}</div>
                <div className="hidden lg:flex relative z-10 flex-1 flex-col justify-between p-7 xl:p-10">
                  {leftPanel}
                </div>
              </>
            ) : (
              <div className="relative z-10 flex-1 flex flex-col justify-between px-5 py-4 sm:px-8 sm:py-6 lg:p-7 xl:p-10">
                {leftPanel}
              </div>
            )}
          </aside>
        )}

        <section
          aria-label={title || 'Authentication form'}
          className={`${
            leftPanel || mobileCompactSummary ? 'lg:col-span-7' : 'lg:col-span-12'
          } px-4 py-4 sm:px-8 sm:py-5 lg:px-10 lg:py-4 xl:px-14 flex items-center justify-center bg-[#F7F8FC] dark:bg-[#0B0E17] transition-colors duration-300`}
        >
          <motion.div
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            transition={
              shouldReduceMotion
                ? { duration: 0.15 }
                : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
            }
            className="w-full max-w-[500px]"
          >
            <div className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-5 sm:p-6 shadow-[0_10px_30px_-16px_rgba(17,19,34,0.12)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]">
              <div className="mb-4">
                {eyebrow && (
                  <p className="font-mono font-semibold text-[11px] uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E] mb-1.5">
                    {eyebrow}
                  </p>
                )}

                <h1 className="font-display font-bold text-xl sm:text-2xl lg:text-[28px] leading-[1.15] text-[#111322] dark:text-[#F4F6FB] tracking-tight">
                  {title}
                </h1>

                {subtitle && (
                  <p className="mt-1.5 font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-snug">
                    {subtitle}
                  </p>
                )}
              </div>

              <div>{children}</div>

              {footer && (
                <div className="mt-4 pt-3.5 border-t border-[#E2E5F0] dark:border-[#23293D] font-sans text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2]">
                  {footer}
                </div>
              )}
            </div>
          </motion.div>
        </section>
      </main>
    </div>
  );
}
