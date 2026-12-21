import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed && parsed.error) {
        readable = `Sync interrupted (${parsed.operationType || 'request'}): ${parsed.error}`;
      }
    } catch {
      // plain error message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error): void {
    console.error('MY ERA ErrorBoundary caught:', error);
  }

  handleReload = (): void => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen flex items-center justify-center p-6"
          style={{
            backgroundColor: 'var(--era-canvas)',
            color: 'var(--era-text-primary)',
          }}
        >
          <div
            className="max-w-md w-full p-8 space-y-5"
            style={{
              backgroundColor: 'var(--era-surface)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="flex items-center gap-3">
              <ShieldAlert className="w-6 h-6 shrink-0" style={{ color: 'var(--era-danger)' }} />
              <h1 className="text-xl font-bold era-display">Something paused your journey</h1>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap"
              style={{
                backgroundColor: 'var(--era-accent)',
                color: 'var(--era-accent-text)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <RefreshCw className="w-4 h-4" />
              Reload MY ERA
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
