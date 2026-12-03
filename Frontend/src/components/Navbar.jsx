import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, ArrowRight, ChevronDown, User, Sparkles, History, Camera, LogOut } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import ThemeToggle from './ThemeToggle';
import UserAvatar from './auth/UserAvatar';
import ProfileAvatarModal from './auth/ProfileAvatarModal';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';

const getStoredActiveTwinSlug = () => {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const rawSlug = window.localStorage.getItem('activeTwinSlug');
    if (typeof rawSlug === 'string') {
      const trimmed = rawSlug.trim();
      if (trimmed && trimmed !== 'undefined' && trimmed !== 'null') {
        return trimmed;
      }
    }
  } catch {
    return null;
  }
  return null;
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
  const { user, activeTwinSlug, isAuthenticated, isInitializing, logoutUser } = useAuth();
  const { toast } = useToast();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const profileTriggerRef = useRef(null);
  const profilePopoverRef = useRef(null);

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
      const clickedTrigger =
        profileTriggerRef.current && profileTriggerRef.current.contains(e.target);
      const clickedPopover =
        profilePopoverRef.current && profilePopoverRef.current.contains(e.target);

      if (!clickedTrigger && !clickedPopover) {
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

  const openAvatarModal = () => {
    setIsProfileMenuOpen(false);
    setIsMobileMenuOpen(false);
    setIsAvatarModalOpen(true);
  };

  const handleSignOut = () => {
    const onWorkspaceRoute =
      location.pathname === '/digital-twin' ||
      location.pathname === '/resume-builder' ||
      location.pathname === '/history' ||
      location.pathname.startsWith('/digital-twin/') ||
      location.pathname.startsWith('/resume-builder/') ||
      location.pathname.startsWith('/history/');

    logoutUser();
    setIsProfileMenuOpen(false);
    setIsMobileMenuOpen(false);
    setIsAvatarModalOpen(false);
    toast.info('Signed out successfully.');

    if (onWorkspaceRoute) {
      navigate('/', { replace: true });
    }
  };

  const isHistoryRoute =
    location.pathname === '/history' || location.pathname.startsWith('/history/');

  const isDigitalTwinRoute =
    location.pathname === '/digital-twin' ||
    location.pathname.startsWith('/digital-twin/') ||
    location.pathname.startsWith('/resume-builder/');

  const effectiveActiveTwinSlug = activeTwinSlug || getStoredActiveTwinSlug();
  const showDigitalTwinLink = isDigitalTwinRoute || Boolean(effectiveActiveTwinSlug);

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

  const firstName = getFirstName(user?.name);
  const formattedLastLogin = formatLastLogin(user?.lastLoginAt);
  const signInCount = Number(user?.loginCount) > 0 ? Number(user.loginCount) : 1;

  const profileDirectoryLinks = [
    {
      to: '/history',
      label: 'Resume History',
      subtitle: 'All uploaded twins & archives',
      index: '01',
      icon: History,
      isActive: isHistoryRoute,
    },
    {
      to: '/digital-twin',
      label: 'My Digital Twin',
      subtitle: '3D skill graph & recruiter feed',
      index: '02',
      icon: User,
      isActive: isDigitalTwinRoute,
    },
    {
      to: '/studio',
      label: 'Ingestion Studio',
      subtitle: 'Upload & synthesize new PDF',
      index: '03',
      icon: Sparkles,
      isActive: isStudioActive,
    },
  ];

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

          <div className="relative self-stretch flex items-center gap-1.5 sm:gap-2.5 shrink-0">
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
              <div className="hidden md:block">
                <button
                  ref={profileTriggerRef}
                  type="button"
                  onClick={() => setIsProfileMenuOpen((prev) => !prev)}
                  aria-expanded={isProfileMenuOpen}
                  aria-controls="desktop-profile-menu"
                  aria-label="Account overview and shortcuts"
                  className="inline-flex items-center gap-2 min-h-[40px] pl-1.5 pr-2.5 rounded-xl border border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#1E293B] hover:border-[#B25B3E]/50 dark:hover:border-[#E07A5F]/50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                >
                  <UserAvatar
                    name={user.name}
                    avatarUrl={user.avatarUrl}
                    size="sm"
                    variant="trigger"
                  />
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

            <AnimatePresence>
              {!isInitializing && isAuthenticated && user && isProfileMenuOpen && (
                <motion.div
                  ref={profilePopoverRef}
                  id="desktop-profile-menu"
                  role="region"
                  aria-label="Account menu"
                  key="desktop-profile-dropdown"
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
                  animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
                  transition={{
                    duration: shouldReduceMotion ? 0.1 : 0.18,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="hidden md:block absolute right-0 top-full mt-3 w-[340px] max-w-[calc(100vw-2rem)] origin-top-right rounded-2xl border border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#1E293B] shadow-[0_18px_42px_-16px_rgba(29,43,58,0.22)] dark:shadow-[0_20px_48px_-16px_rgba(0,0,0,0.65),inset_0_1px_0_0_rgba(255,255,255,0.06)] overflow-hidden z-50"
                >
                  <div className="relative px-4 py-3.5 border-b border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9]/75 dark:bg-[#0F172A]/60 overflow-hidden">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 dark:hidden"
                      style={{
                        backgroundImage:
                          'linear-gradient(to right, rgba(29, 43, 58, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(29, 43, 58, 0.045) 1px, transparent 1px)',
                        backgroundSize: '24px 24px',
                      }}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none hidden dark:block absolute inset-0"
                      style={{
                        backgroundImage:
                          'linear-gradient(to right, rgba(148, 163, 184, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.06) 1px, transparent 1px)',
                        backgroundSize: '24px 24px',
                      }}
                    />

                    <div className="relative z-10 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={openAvatarModal}
                          aria-label="View or update profile picture"
                          className="relative group shrink-0 rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                        >
                          <UserAvatar
                            name={user.name}
                            avatarUrl={user.avatarUrl}
                            size="md"
                          />
                          <span
                            aria-hidden="true"
                            className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] flex items-center justify-center shadow-xs group-hover:border-[#B25B3E] dark:group-hover:border-[#E07A5F] transition-colors"
                          >
                            <Camera className="w-2.5 h-2.5 text-[#1D2B3A] dark:text-[#F8FAFC]" />
                          </span>
                        </button>
                        <div className="min-w-0">
                          <p className="font-serif font-bold text-[17px] leading-tight text-[#1D2B3A] dark:text-[#F8FAFC] truncate">
                            {user.name}
                          </p>
                          <p className="text-xs text-[#6E6860] dark:text-[#94A3B8] truncate mt-0.5">
                            {user.email}
                          </p>
                          <button
                            type="button"
                            onClick={openAvatarModal}
                            className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#B25B3E] dark:text-[#E07A5F] hover:underline cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                          >
                            <Camera className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>{user.avatarUrl ? 'Edit photo' : 'Add photo'}</span>
                          </button>
                        </div>
                      </div>

                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#047857]/10 dark:bg-[#10B981]/15 border border-[#047857]/20 dark:border-[#10B981]/25 text-[#047857] dark:text-[#34D399] font-mono text-[10px] font-semibold uppercase tracking-widest shrink-0">
                        Verified
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 divide-x divide-[#E5E1D8] dark:divide-[#334155] border-b border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#1E293B]">
                    <div className="px-4 py-2.5 min-w-0">
                      <span className="block font-mono text-[10px] font-semibold uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8]">
                        Active Twin
                      </span>
                      {effectiveActiveTwinSlug ? (
                        <span
                          title={effectiveActiveTwinSlug}
                          className="mt-1 flex items-center gap-1.5 min-w-0"
                        >
                          <span
                            aria-hidden="true"
                            className="w-1.5 h-1.5 rounded-full bg-[#047857] dark:bg-[#34D399] shrink-0"
                          />
                          <span className="font-mono text-[11px] font-medium text-[#1D2B3A] dark:text-[#F8FAFC] truncate">
                            {effectiveActiveTwinSlug}
                          </span>
                        </span>
                      ) : (
                        <span className="mt-1 block font-mono text-[11px] text-[#6E6860] dark:text-[#94A3B8]">
                          None yet
                        </span>
                      )}
                    </div>

                    <div className="px-4 py-2.5 min-w-0">
                      <span className="block font-mono text-[10px] font-semibold uppercase tracking-widest text-[#6E6860] dark:text-[#94A3B8]">
                        Sign-Ins
                      </span>
                      <div className="mt-1 flex items-baseline gap-1.5">
                        <span className="font-mono text-xs font-semibold text-[#1D2B3A] dark:text-[#F8FAFC] tabular-nums">
                          {signInCount}
                        </span>
                        <span className="font-sans text-[11px] text-[#6E6860] dark:text-[#94A3B8]">
                          Recorded
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="p-2 space-y-0.5">
                    {profileDirectoryLinks.map((item) => {
                      const RowIcon = item.icon;
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          aria-current={item.isActive ? 'page' : undefined}
                          onClick={() => setIsProfileMenuOpen(false)}
                          className={`min-h-[44px] rounded-xl px-3 py-2 flex items-center justify-between gap-3 transition-colors group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E] ${
                            item.isActive
                              ? 'bg-[#F3EFE9] dark:bg-[#0F172A]/80 border border-[#E5E1D8] dark:border-[#334155]'
                              : 'border border-transparent hover:bg-[#F3EFE9] dark:hover:bg-[#0F172A]/70'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <RowIcon
                              aria-hidden="true"
                              className={`w-4 h-4 shrink-0 transition-colors ${
                                item.isActive
                                  ? 'text-[#B25B3E] dark:text-[#E07A5F]'
                                  : 'text-[#5C5751] dark:text-[#94A3B8] group-hover:text-[#B25B3E] dark:group-hover:text-[#E07A5F]'
                              }`}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm font-sans font-medium text-[#1D2B3A] dark:text-[#F8FAFC] leading-tight truncate">
                                  {item.label}
                                </span>
                                {item.isActive && (
                                  <span
                                    aria-hidden="true"
                                    className="w-1.5 h-1.5 rounded-full bg-[#B25B3E] dark:bg-[#E07A5F] shrink-0"
                                  />
                                )}
                              </div>
                              <p className="text-[11px] font-sans text-[#6E6860] dark:text-[#94A3B8] truncate leading-snug mt-0.5">
                                {item.subtitle}
                              </p>
                            </div>
                          </div>
                          <span
                            aria-hidden="true"
                            className={`font-mono text-[10px] font-semibold tracking-wider tabular-nums shrink-0 ${
                              item.isActive
                                ? 'text-[#B25B3E] dark:text-[#E07A5F]'
                                : 'text-[#6E6860] dark:text-[#94A3B8]'
                            }`}
                          >
                            {item.index}
                          </span>
                        </Link>
                      );
                    })}
                  </div>

                  <div className="px-4 py-2.5 border-t border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9]/55 dark:bg-[#0F172A]/50 flex items-center justify-between gap-3">
                    <p
                      title={formattedLastLogin || undefined}
                      className="font-mono text-[10px] leading-snug text-[#6E6860] dark:text-[#94A3B8] truncate min-w-0"
                    >
                      {formattedLastLogin ? `Last sign-in · ${formattedLastLogin}` : 'Active session'}
                    </p>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg text-xs font-medium text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800/50 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                    >
                      <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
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
                  <div className="rounded-xl border border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9]/80 dark:bg-[#0F172A]/70 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={openAvatarModal}
                          aria-label="View or update profile picture"
                          className="relative group min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0 rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                        >
                          <UserAvatar
                            name={user.name}
                            avatarUrl={user.avatarUrl}
                            size="lg"
                          />
                          <span
                            aria-hidden="true"
                            className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] flex items-center justify-center shadow-xs group-hover:border-[#B25B3E] dark:group-hover:border-[#E07A5F] transition-colors"
                          >
                            <Camera className="w-2.5 h-2.5 text-[#1D2B3A] dark:text-[#F8FAFC]" />
                          </span>
                        </button>
                        <div className="min-w-0">
                          <p className="font-serif font-bold text-sm text-[#1D2B3A] dark:text-[#F8FAFC] leading-tight truncate">
                            {user.name}
                          </p>
                          <p className="text-xs text-[#6E6860] dark:text-[#94A3B8] truncate mt-0.5">
                            {user.email}
                          </p>
                          <button
                            type="button"
                            onClick={openAvatarModal}
                            className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#B25B3E] dark:text-[#E07A5F] hover:underline cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                          >
                            <Camera className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>{user.avatarUrl ? 'Manage photo' : 'Add photo'}</span>
                          </button>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-[#047857]/10 dark:bg-[#10B981]/15 border border-[#047857]/20 dark:border-[#10B981]/25 text-[#047857] dark:text-[#34D399] font-mono text-[10px] font-semibold uppercase tracking-widest shrink-0">
                        Verified
                      </span>
                    </div>

                    <div className="pt-2 border-t border-[#E5E1D8]/80 dark:border-[#334155]/80 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-mono text-[10px] text-[#6E6860] dark:text-[#94A3B8]">
                      <span className="inline-flex items-center gap-1.5 min-w-0 max-w-full">
                        <span
                          aria-hidden="true"
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            effectiveActiveTwinSlug
                              ? 'bg-[#047857] dark:bg-[#34D399]'
                              : 'bg-[#6E6860]/50 dark:bg-[#94A3B8]/50'
                          }`}
                        />
                        <span className="truncate">
                          {effectiveActiveTwinSlug ? `Twin: ${effectiveActiveTwinSlug}` : 'No active twin'}
                        </span>
                      </span>
                      {formattedLastLogin && (
                        <span className="truncate">Last sign-in: {formattedLastLogin}</span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      to="/history"
                      onClick={() => setIsMobileMenuOpen(false)}
                      aria-current={isHistoryRoute ? 'page' : undefined}
                      className={`min-h-[44px] py-2.5 px-3 flex items-center justify-center gap-1.5 rounded-xl border text-xs font-sans font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E] ${
                        isHistoryRoute
                          ? 'bg-[#EDE8DF] dark:bg-[#334155]/75 border-[#B25B3E]/40 dark:border-[#E07A5F]/40 text-[#1D2B3A] dark:text-[#F8FAFC]'
                          : 'border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#0F172A]/60 text-[#1D2B3A] dark:text-[#F8FAFC] hover:bg-[#F3EFE9] dark:hover:bg-[#334155]/50'
                      }`}
                    >
                      <History className="w-3.5 h-3.5 text-[#B25B3E] dark:text-[#E07A5F] shrink-0" aria-hidden="true" />
                      <span className="truncate">Resume History</span>
                    </Link>
                    <Link
                      to="/digital-twin"
                      onClick={() => setIsMobileMenuOpen(false)}
                      aria-current={isDigitalTwinRoute ? 'page' : undefined}
                      className={`min-h-[44px] py-2.5 px-3 flex items-center justify-center gap-1.5 rounded-xl border text-xs font-sans font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E] ${
                        isDigitalTwinRoute
                          ? 'bg-[#EDE8DF] dark:bg-[#334155]/75 border-[#B25B3E]/40 dark:border-[#E07A5F]/40 text-[#1D2B3A] dark:text-[#F8FAFC]'
                          : 'border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#0F172A]/60 text-[#1D2B3A] dark:text-[#F8FAFC] hover:bg-[#F3EFE9] dark:hover:bg-[#334155]/50'
                      }`}
                    >
                      <User className="w-3.5 h-3.5 text-[#B25B3E] dark:text-[#E07A5F] shrink-0" aria-hidden="true" />
                      <span className="truncate">My Digital Twin</span>
                    </Link>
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

      {!isInitializing && isAuthenticated && user && (
        <ProfileAvatarModal
          isOpen={isAvatarModalOpen}
          onClose={() => setIsAvatarModalOpen(false)}
        />
      )}
    </header>
  );
}
