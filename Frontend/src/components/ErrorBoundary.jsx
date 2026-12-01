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
          className="min-h-screen bg-[#F7F4EF] dark:bg-[#0F172A] text-[#1D2B3A] dark:text-[#F8FAFC] flex items-center justify-center px-4 py-12 font-sans transition-colors duration-300"
        >
          <section
            role="alert"
            aria-labelledby="error-boundary-heading"
            className="w-full max-w-md bg-[#FCFAF6] dark:bg-[#1E293B] border border-[#E5E1D8] dark:border-[#334155] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] rounded-2xl p-6 sm:p-8 text-center shadow-sm shadow-[#1D2B3A]/5 dark:shadow-black/30"
          >
            <div
              aria-hidden="true"
              className="w-12 h-12 rounded-2xl bg-[#F3EFE9] dark:bg-[#0F172A] border border-[#E5E1D8] dark:border-[#334155] text-[#B25B3E] dark:text-[#E07A5F] flex items-center justify-center mx-auto mb-5"
            >
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>

            <h1
              id="error-boundary-heading"
              className="font-serif font-bold text-2xl sm:text-3xl text-[#1D2B3A] dark:text-[#F8FAFC] tracking-tight mb-2.5"
            >
              Something went wrong.
            </h1>

            <p className="text-sm text-[#5C5751] dark:text-[#CBD5E1] leading-relaxed mb-6">
              An unexpected display issue interrupted this view, so please reload or return home to continue.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#B25B3E] hover:bg-[#994A30] dark:bg-[#E07A5F] dark:hover:bg-[#CA6A4F] text-[#FFFFFF] dark:text-[#0F172A] font-sans font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E] dark:focus-visible:ring-offset-[#1E293B]"
              >
                <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Reload Page</span>
              </button>

              <button
                type="button"
                onClick={this.handleReturnHome}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F3EFE9] dark:bg-[#0F172A] hover:bg-[#EDE8DF] dark:hover:bg-[#334155] text-[#1D2B3A] dark:text-[#F8FAFC] border border-[#E5E1D8] dark:border-[#334155] hover:border-[#D5CFC4] dark:hover:border-[#475569] font-sans font-medium text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E] dark:focus-visible:ring-offset-[#1E293B]"
              >
                <Home className="w-4 h-4 shrink-0 text-[#B25B3E] dark:text-[#E07A5F]" aria-hidden="true" />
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
