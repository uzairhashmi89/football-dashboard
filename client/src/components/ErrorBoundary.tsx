import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';

interface State {
  error: Error | null;
}

/** Catches rendering errors so one broken view doesn't blank the whole app. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('View crashed', error, info.componentStack);
  }

  override render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="flex flex-col items-center gap-3 py-16 text-center">
        <div className="flex size-11 items-center justify-center rounded-full bg-live-soft text-live">
          <AlertTriangle className="size-5" aria-hidden />
        </div>
        <p className="font-semibold text-ink">This view failed to load</p>
        <p className="max-w-md text-sm text-muted">The data may be in an unexpected format. Try reloading the page.</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="h-9 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink hover:bg-surface-2"
        >
          Reload
        </button>
      </div>
    );
  }
}
