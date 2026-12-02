import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, ArrowRight, ChevronDown, User, Sparkles, LogOut } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import ThemeToggle from './ThemeToggle';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';

const hasStoredActiveTwin = () => {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    const rawSlug = window.localStorage.getItem('activeTwinSlug');
    if (typeof rawSlug === 'string') {
      const trimmed = rawSlug.trim();
      return Boolean(trimmed && trimmed !== 'undefined' && trimmed !== 'null');
    }
  } catch {
    return false;
  }
  return false;
};

const getInitials = (name) => {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'DT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const getFirstName = (name) => {
  const first = String(name || '').trim().split(/\s+/)[0];
  return first || 'Account';
};

const formatLastLogin = (isoDate) => {
  if (!isoDate) return '';
  try {
    const parsed = new Date(isoDate);
    if (Number.isNaN(parsed.getTime())) return '';
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(parsed);
  } catch {
    return '';
  }
};

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const { user, isAuthenticated, isInitializing, logoutUser } = useAuth();
  const { toast } = useToast();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);
  const profileTriggerRef = useRef(null);

  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsProfileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isMobileMenuOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileMenuOpen]);

  useEffect(() => {
    if (!isProfileMenuOpen) return undefined;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsProfileMenuOpen(false);
        profileTriggerRef.current?.focus();
      }
    };

    const handleMouseDown = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setIsProfileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [isProfileMenuOpen]);

  const handleSignOut = () => {
    const onWorkspaceRoute =
      location.pathname === '/digital-twin' ||
      location.pathname === '/resume-builder' ||
      location.pathname.startsWith('/digital-twin/') ||
      location.pathname.startsWith('/resume-builder/');

    logoutUser();
    setIsProfileMenuOpen(false);
    setIsMobileMenuOpen(false);
    toast.info('Signed out successfully.');

    if (onWorkspaceRoute) {
      navigate('/', { replace: true });
    }
  };

  const isDigitalTwinRoute =
    location.pathname === '/digital-twin' ||
    location.pathname.startsWith('/digital-twin/') ||
    location.pathname.startsWith('/resume-builder/');

  const showDigitalTwinLink = isDigitalTwinRoute || hasStoredActiveTwin();

  const navLinks = [
    { label: 'Home', path: '/', isActive: (path) => path === '/' },
    { label: 'How It Works', path: '/how-it-works', isActive: (path) => path === '/how-it-works' },
    { label: 'About', path: '/about', isActive: (path) => path === '/about' },
    ...(showDigitalTwinLink
      ? [
          {
            label: 'Digital Twin',
            path: '/digital-twin',
            isActive: (path) =>
              path === '/digital-twin' ||
              path.startsWith('/digital-twin/') ||
              path.startsWith('/resume-builder/'),
          },
        ]
      : []),
  ];

  const isStudioActive = location.pathname === '/studio' || location.pathname === '/result';
  const studioButtonStyle = isStudioActive
    ? 'bg-[#9E4D32] dark:bg-[#B25B3E] shadow-sm ring-2 ring-[#B25B3E]/35 dark:ring-[#E07A5F]/40 ring-offset-2 ring-offset-[#FCFAF6] dark:ring-offset-[#1E293B]'
    : 'bg-[#B25B3E] hover:bg-[#9E4D32] dark:hover:bg-[#C46546] shadow-xs';

  const initials = getInitials(user?.name);
  const firstName = getFirstName(user?.name);
  const formattedLastLogin = formatLastLogin(user?.lastLoginAt);

  const renderStudioButtonContent = (isMobile = false) => (
    <>
      {isStudioActive && (
        <span
          className={`w-1.5 h-1.5 rounded-full bg-[#34D399] shrink-0 ${
            shouldReduceMotion ? '' : 'animate-pulse motion-reduce:animate-none'
          }`}
          aria-hidden="true"
        />
      )}
      <span>{isStudioActive ? 'In Studio' : 'Launch Studio'}</span>
      {!isStudioActive && (
        <ArrowRight className={isMobile ? 'w-4 h-4' : 'w-3.5 h-3.5'} aria-hidden="true" />
      )}
    </>
  );

  return (
    <header className="sticky top-0 z-40 px-4 sm:px-6 pt-3 sm:pt-4">
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            key="mobile-nav-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.15 }}
            onClick={() => setIsMobileMenuOpen(false)}
            aria-hidden="true"
            className="fixed inset-0 z-40 bg-[#1D2B3A]/20 dark:bg-black/45 backdrop-blur-[1px] md:hidden"
          />
        )}
      </AnimatePresence>

      <div className="relative z-50 max-w-6xl mx-auto">
        <nav
          aria-label="Primary navigation"
          className="relative z-50 rounded-2xl bg-[#FCFAF6]/85 dark:bg-[#1E293B]/85 backdrop-blur-xl border border-[#E5E1D8] dark:border-[#334155] shadow-[0_8px_24px_-12px_rgba(29,43,58,0.12)] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] px-3.5 sm:px-5 h-14 sm:h-16 flex items-center justify-between gap-2 lg:gap-4 transition-colors"
        >
          <Link
            to="/"
            aria-label="Digital Twin Home"
            className="flex items-center gap-2.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E] rounded-xl p-1 -m-1"
          >
            <div
              aria-hidden="true"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#1D2B3A] dark:bg-[#B25B3E] text-[#FCFAF6] flex items-center justify-center font-serif font-bold text-xs sm:text-sm shadow-xs shrink-0 select-none"
            >
              DT
            </div>
            <span className="font-serif font-semibold text-base sm:text-lg text-[#1D2B3A] dark:text-[#F8FAFC] tracking-tight">
              Digital Twin
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-0.5 lg:gap-1">
            {navLinks.map((link) => {
              const isActive = link.isActive(location.pathname);
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  aria-current={isActive ? 'page' : undefined}
                  className={`px-2 lg:px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-sans whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E] ${
                    isActive
                      ? 'bg-[#EDE8DF]/90 dark:bg-[#334155]/65 text-[#1D2B3A] dark:text-[#F8FAFC] font-semibold'
                      : 'text-[#5C5751] dark:text-[#CBD5E1] hover:text-[#1D2B3A] dark:hover:text-[#F8FAFC] hover:bg-[#F3EFE9]/80 dark:hover:bg-[#334155]/35'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <ThemeToggle />

            {!isInitializing && !isAuthenticated && (
              <Link
                to="/sign-in"
                aria-current={location.pathname === '/sign-in' ? 'page' : undefined}
                className="hidden md:inline-flex items-center justify-center min-h-[40px] px-2.5 lg:px-3.5 rounded-xl text-sm font-medium border border-[#E5E1D8] dark:border-[#334155] text-[#1D2B3A] dark:text-[#F8FAFC] hover:bg-[#F3EFE9] dark:hover:bg-[#334155] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
              >
                Sign In
              </Link>
            )}

            {!isInitializing && isAuthenticated && user && (
              <div ref={profileMenuRef} className="relative hidden md:block">
                <button
                  ref={profileTriggerRef}
                  type="button"
                  onClick={() => setIsProfileMenuOpen((prev) => !prev)}
                  aria-expanded={isProfileMenuOpen}
                  aria-haspopup="menu"
                  aria-controls="desktop-profile-menu"
                  aria-label="Account menu"
                  className="inline-flex items-center gap-2 min-h-[40px] pl-1.5 pr-2.5 rounded-xl border border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#1E293B] hover:border-[#B25B3E]/50 dark:hover:border-[#E07A5F]/50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                >
                  <span
                    aria-hidden="true"
                    className="w-7 h-7 rounded-lg bg-[#B25B3E]/12 dark:bg-[#E07A5F]/15 text-[#B25B3E] dark:text-[#E07A5F] flex items-center justify-center font-serif font-semibold text-xs shrink-0 select-none"
                  >
                    {initials}
                  </span>
                  <span className="hidden lg:inline max-w-[100px] truncate text-sm font-medium text-[#1D2B3A] dark:text-[#F8FAFC]">
                    {firstName}
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`w-3.5 h-3.5 text-[#5C5751] dark:text-[#94A3B8] transition-transform duration-150 ${
                      isProfileMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {isProfileMenuOpen && (
                    <motion.div
                      id="desktop-profile-menu"
                      role="menu"
                      aria-label="Account menu"
                      key="desktop-profile-dropdown"
                      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
                      animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
                      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
                      transition={{ duration: 0.16, ease: 'easeOut' }}
                      className="absolute right-0 mt-2.5 w-72 rounded-2xl border border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#1E293B] shadow-xl dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_20px_40px_-14px_rgba(0,0,0,0.6)] overflow-hidden z-50"
                    >
                      <div className="p-4 border-b border-[#E5E1D8] dark:border-[#334155] space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-serif font-semibold text-base text-[#1D2B3A] dark:text-[#F8FAFC] truncate">
                            {user.name}
                          </p>
                          <span className="px-2 py-0.5 rounded-full bg-[#047857]/10 dark:bg-[#10B981]/15 text-[#047857] dark:text-[#34D399] font-mono text-[10px] font-semibold uppercase tracking-wider shrink-0">
                            Verified
                          </span>
                        </div>
                        <p className="text-xs text-[#6E6860] dark:text-[#94A3B8] truncate">
                          {user.email}
                        </p>
                        {formattedLastLogin && (
                          <p className="pt-1 font-mono text-[11px] text-[#6E6860] dark:text-[#94A3B8] truncate">
                            Last sign-in: {formattedLastLogin}
                          </p>
                        )}
                      </div>

                      <div className="p-1.5 space-y-0.5">
                        <Link
                          to="/digital-twin"
                          role="menuitem"
                          onClick={() => setIsProfileMenuOpen(false)}
                          className="min-h-[44px] rounded-xl px-3 flex items-center gap-2.5 text-sm font-sans text-[#1D2B3A] dark:text-[#F8FAFC] hover:bg-[#F3EFE9] dark:hover:bg-[#334155]/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                        >
                          <User className="w-4 h-4 text-[#B25B3E] dark:text-[#E07A5F] shrink-0" aria-hidden="true" />
                          <span>My Digital Twin</span>
                        </Link>
                        <Link
                          to="/studio"
                          role="menuitem"
                          onClick={() => setIsProfileMenuOpen(false)}
                          className="min-h-[44px] rounded-xl px-3 flex items-center gap-2.5 text-sm font-sans text-[#1D2B3A] dark:text-[#F8FAFC] hover:bg-[#F3EFE9] dark:hover:bg-[#334155]/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                        >
                          <Sparkles className="w-4 h-4 text-[#B25B3E] dark:text-[#E07A5F] shrink-0" aria-hidden="true" />
                          <span>Ingestion Studio</span>
                        </Link>
                      </div>

                      <div className="p-1.5 border-t border-[#E5E1D8] dark:border-[#334155]">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleSignOut}
                          className="w-full min-h-[44px] rounded-xl px-3 flex items-center gap-2.5 text-sm font-sans font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                        >
                          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            <Link
              to="/studio"
              aria-current={isStudioActive ? 'page' : undefined}
              className={`hidden sm:inline-flex items-center gap-2 text-[#FFFFFF] text-xs sm:text-sm font-sans font-semibold px-3 lg:px-4 py-2 rounded-xl transition-all active:scale-[0.98] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E] ${studioButtonStyle}`}
            >
              {renderStudioButtonContent(false)}
            </Link>

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="md:hidden flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl text-[#1D2B3A] dark:text-[#F8FAFC] hover:bg-[#EDE8DF] dark:hover:bg-[#334155]/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
            >
              {isMobileMenuOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </nav>

        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.nav
              id="mobile-nav-drawer"
              aria-label="Mobile navigation"
              key="mobile-nav-panel"
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="absolute inset-x-0 top-full mt-2 md:hidden z-50 rounded-2xl bg-[#FCFAF6]/95 dark:bg-[#1E293B]/95 backdrop-blur-2xl border border-[#E5E1D8] dark:border-[#334155] shadow-[0_18px_38px_-14px_rgba(29,43,58,0.2)] dark:shadow-[0_22px_45px_-14px_rgba(0,0,0,0.6)] p-4 flex flex-col gap-1.5 max-h-[calc(100dvh-5.5rem)] overflow-y-auto"
            >
              {navLinks.map((link) => {
                const isActive = link.isActive(location.pathname);
                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`min-h-[44px] py-3 px-4 flex items-center rounded-xl text-sm font-sans transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E] ${
                      isActive
                        ? 'bg-[#EDE8DF]/90 dark:bg-[#334155]/65 text-[#1D2B3A] dark:text-[#F8FAFC] font-semibold'
                        : 'text-[#5C5751] dark:text-[#CBD5E1] hover:text-[#1D2B3A] dark:hover:text-[#F8FAFC] hover:bg-[#F3EFE9] dark:hover:bg-[#334155]/40'
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}

              <div className="pt-2 mt-1 border-t border-[#E5E1D8] dark:border-[#334155]">
                <Link
                  to="/studio"
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-current={isStudioActive ? 'page' : undefined}
                  className={`w-full min-h-[44px] py-3 px-4 flex items-center justify-center gap-2 text-[#FFFFFF] text-sm font-sans font-semibold rounded-xl transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E] ${studioButtonStyle}`}
                >
                  {renderStudioButtonContent(true)}
                </Link>
              </div>

              {!isInitializing && !isAuthenticated && (
                <div className="pt-2.5 mt-1 border-t border-[#E5E1D8] dark:border-[#334155] grid grid-cols-2 gap-2.5">
                  <Link
                    to="/sign-in"
                    onClick={() => setIsMobileMenuOpen(false)}
                    aria-current={location.pathname === '/sign-in' ? 'page' : undefined}
                    className="min-h-[44px] py-2.5 px-3 flex items-center justify-center rounded-xl border border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9]/80 dark:bg-[#0F172A]/75 text-sm font-sans font-medium text-[#1D2B3A] dark:text-[#F8FAFC] hover:bg-[#EDE8DF] dark:hover:bg-[#334155] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/sign-up"
                    onClick={() => setIsMobileMenuOpen(false)}
                    aria-current={location.pathname === '/sign-up' ? 'page' : undefined}
                    className="min-h-[44px] py-2.5 px-3 flex items-center justify-center rounded-xl bg-[#1D2B3A] dark:bg-[#B25B3E] hover:bg-[#2A3D52] dark:hover:bg-[#C46546] text-[#FCFAF6] text-sm font-sans font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                  >
                    Create Account
                  </Link>
                </div>
              )}

              {!isInitializing && isAuthenticated && user && (
                <div className="pt-2.5 mt-1 border-t border-[#E5E1D8] dark:border-[#334155] space-y-2.5">
                  <div className="rounded-xl border border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9]/80 dark:bg-[#0F172A]/70 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          aria-hidden="true"
                          className="w-8 h-8 rounded-lg bg-[#B25B3E]/12 dark:bg-[#E07A5F]/15 text-[#B25B3E] dark:text-[#E07A5F] flex items-center justify-center font-serif font-semibold text-xs shrink-0 select-none"
                        >
                          {initials}
                        </span>
                        <p className="font-serif font-semibold text-sm text-[#1D2B3A] dark:text-[#F8FAFC] truncate">
                          {user.name}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-[#047857]/10 dark:bg-[#10B981]/15 text-[#047857] dark:text-[#34D399] font-mono text-[10px] font-semibold uppercase tracking-wider shrink-0">
                        Verified
                      </span>
                    </div>
                    <p className="text-xs text-[#6E6860] dark:text-[#94A3B8] truncate">
                      {user.email}
                    </p>
                    {formattedLastLogin && (
                      <p className="font-mono text-[11px] text-[#6E6860] dark:text-[#94A3B8] truncate">
                        Last sign-in: {formattedLastLogin}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full min-h-[44px] py-2.5 px-4 flex items-center justify-center gap-2 rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/80 dark:bg-rose-950/35 text-sm font-sans font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                  >
                    <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </motion.nav>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
