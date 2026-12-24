import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let friendly = 'Something unexpected happened while rendering this screen.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed.error) {
        friendly = parsed.error.toLowerCase().includes('permission')
          ? 'Access was denied for this request. Please verify your sign-in status and permissions.'
          : parsed.error;
      }
    } catch {
      if (error.message && error.message.length < 180) {
        friendly = error.message;
      }
    }
    return { hasError: true, message: friendly };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI ErrorBoundary caught error:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-[100dvh] w-full max-w-[430px] mx-auto px-5 py-12 flex flex-col items-center justify-center text-center bg-[var(--bg-primary)] text-[var(--text-primary)]">
        <div
          className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4"
          style={{ backgroundColor: 'var(--status-danger-soft)' }}
        >
          <AlertTriangle className="w-6 h-6" style={{ color: 'var(--status-danger)' }} />
        </div>
        <h1 className="text-lg font-semibold mb-2">Unable to display this view</h1>
        <p className="text-sm text-[var(--text-secondary)] max-w-xs mb-6 leading-relaxed">
          {this.state.message}
        </p>
        <button
          type="button"
          onClick={() => {
            this.setState({ hasError: false, message: '' });
            window.location.reload();
          }}
          className="min-h-[44px] px-5 rounded-xl bg-[var(--accent-primary)] text-white text-sm font-semibold inline-flex items-center gap-2 active:scale-[0.98] transition-transform"
        >
          <RotateCcw className="w-4 h-4" />
          Reload app
        </button>
      </div>
    );
  }
}
