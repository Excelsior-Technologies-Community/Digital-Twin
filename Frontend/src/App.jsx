import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';
import ToastContainer from './components/ToastContainer';
import PageTransition from './components/PageTransition';
import ProtectedRoute from './components/auth/ProtectedRoute';

const Home = lazy(() => import('./pages/Home'));
const About = lazy(() => import('./pages/About'));
const HowItWorks = lazy(() => import('./pages/HowItWorks'));
const Result = lazy(() => import('./pages/Result'));
const DigitalTwin = lazy(() => import('./pages/DigitalTwin'));
const PublicTwinChat = lazy(() => import('./pages/PublicTwinChat'));
const ResumeBuilder = lazy(() => import('./pages/ResumeBuilder'));
const History = lazy(() => import('./pages/History'));
const SignIn = lazy(() => import('./pages/SignIn'));
const SignUp = lazy(() => import('./pages/SignUp'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const NotFound = lazy(() => import('./pages/NotFound'));

function RouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading page"
      className="min-h-[100dvh] w-full bg-[#F7F8FC] dark:bg-[#0B0E17] flex items-center justify-center px-6"
    >
      <div className="w-24 h-1 rounded-full bg-[#E2E5F0] dark:bg-[#23293D] overflow-hidden">
        <div className="h-full w-1/2 rounded-full bg-[#2D295E] dark:bg-[#8DB9F0] animate-pulse motion-reduce:animate-none" />
      </div>
      <span className="sr-only">Loading view...</span>
    </div>
  );
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname, hash]);

  return null;
}

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence
      mode="wait"
      initial={false}
      onExitComplete={() => window.scrollTo({ top: 0, behavior: 'instant' })}
    >
      <Suspense fallback={<RouteFallback />}>
        <Routes location={location} key={location.pathname}>
        <Route
          path="/"
          element={
            <PageTransition>
              <Home />
            </PageTransition>
          }
        />
        <Route
          path="/studio"
          element={
            <PageTransition>
              <Result />
            </PageTransition>
          }
        />
        <Route
          path="/result"
          element={
            <PageTransition>
              <Result />
            </PageTransition>
          }
        />
        <Route
          path="/about"
          element={
            <PageTransition>
              <About />
            </PageTransition>
          }
        />
        <Route
          path="/how-it-works"
          element={
            <PageTransition>
              <HowItWorks />
            </PageTransition>
          }
        />
        <Route
          path="/digital-twin"
          element={
            <PageTransition>
              <DigitalTwin />
            </PageTransition>
          }
        />
        <Route
          path="/digital-twin/:slug/resume-builder"
          element={
            <PageTransition>
              <ResumeBuilder />
            </PageTransition>
          }
        />
        <Route
          path="/resume-builder/:slug"
          element={
            <PageTransition>
              <ResumeBuilder />
            </PageTransition>
          }
        />
        <Route
          path="/twin/:slug"
          element={
            <PageTransition className="h-[100dvh] flex flex-col">
              <PublicTwinChat />
            </PageTransition>
          }
        />
        <Route
          path="/sign-in"
          element={
            <PageTransition>
              <SignIn />
            </PageTransition>
          }
        />
        <Route
          path="/sign-up"
          element={
            <PageTransition>
              <SignUp />
            </PageTransition>
          }
        />
        <Route
          path="/forgot-password"
          element={
            <PageTransition>
              <ForgotPassword />
            </PageTransition>
          }
        />
        <Route
          path="/history"
          element={
            <ProtectedRoute>
              <PageTransition>
                <History />
              </PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="*"
          element={
            <PageTransition>
              <NotFound />
            </PageTransition>
          }
        />
        </Routes>
      </Suspense>
    </AnimatePresence>
  );
}

function AppShell() {
  const navigate = useNavigate();

  return (
    <ErrorBoundary onReset={() => navigate('/', { replace: true })}>
      <ScrollToTop />
      <div className="min-h-screen bg-[#F7F8FC] dark:bg-[#0B0E17] text-[#111322] dark:text-[#F4F6FB] flex flex-col font-sans transition-colors">
        <AnimatedRoutes />
      </div>
      <ToastContainer />
    </ErrorBoundary>
  );
}

const googleClientId = String(import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();

function App() {
  const appContent = (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <Router>
            <AuthProvider>
              <MotionConfig reducedMotion="user">
                <AppShell />
              </MotionConfig>
            </AuthProvider>
          </Router>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );

  return googleClientId ? (
    <GoogleOAuthProvider clientId={googleClientId}>{appContent}</GoogleOAuthProvider>
  ) : (
    appContent
  );
}

export default App;
