import { Component } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    if (import.meta.env.DEV) {
      console.error('ErrorBoundary caught a rendering error:', error, errorInfo);
    }
  }

  handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  handleInlineReset = () => {
    if (typeof this.props.onReset === 'function') {
      this.props.onReset();
    }
    this.setState({ hasError: false });
  };

  handleReturnHome = () => {
    if (typeof this.props.onReset === 'function') {
      this.props.onReset();
      this.setState({ hasError: false });
      return;
    }

    this.setState({ hasError: false });
    if (typeof window !== 'undefined') {
      window.location.assign('/');
    }
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback !== undefined && this.props.fallback !== null) {
        return typeof this.props.fallback === 'function'
          ? this.props.fallback({ resetError: this.handleInlineReset })
          : this.props.fallback;
      }

      return (
        <main
          role="main"
          className="min-h-screen bg-[#F7F8FC] dark:bg-[#0B0E17] text-[#111322] dark:text-[#F4F6FB] flex items-center justify-center px-4 py-12 font-sans transition-colors duration-300"
        >
          <section
            role="alert"
            aria-labelledby="error-boundary-heading"
            className="w-full max-w-md bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-6 sm:p-8 text-center shadow-[0_10px_30px_-14px_rgba(17,19,34,0.08)] dark:shadow-[0_16px_36px_-12px_rgba(0,0,0,0.5)]"
          >
            <div
              aria-hidden="true"
              className="w-12 h-12 rounded-2xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] text-[#2D295E] dark:text-[#8DB9F0] flex items-center justify-center mx-auto mb-5"
            >
              <AlertTriangle className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
            </div>

            <h1
              id="error-boundary-heading"
              className="font-display font-bold text-2xl sm:text-3xl text-[#111322] dark:text-[#F4F6FB] tracking-tight mb-2.5"
            >
              Something went wrong.
            </h1>

            <p className="font-sans text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed mb-6">
              An unexpected display issue interrupted this view, so please reload or return home to continue.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2D295E] hover:bg-[#201C47] dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] text-white dark:text-[#0B0E17] font-sans font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#131724]"
              >
                <RefreshCw className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Reload Page</span>
              </button>

              <button
                type="button"
                onClick={this.handleReturnHome}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] text-[#111322] dark:text-[#F4F6FB] border border-[#E2E5F0] dark:border-[#23293D] hover:border-[#CFD4E6] dark:hover:border-[#323A54] font-sans font-medium text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#131724]"
              >
                <Home className="w-4 h-4 shrink-0 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
                <span>Return Home</span>
              </button>
            </div>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
