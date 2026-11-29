import React from 'react';

interface ErrorBoundaryState {
  error: Error | null;
}

export class EngineErrorBoundary extends React.Component<
  { fallbackTitle?: string; children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div
          role="alert"
          className="p-3 rounded-[var(--uie-radius-sm)] border border-[var(--uie-danger)] bg-[var(--uie-danger-soft)] text-xs text-[var(--uie-danger)]"
        >
          <strong>{this.props.fallbackTitle ?? 'Component error'}:</strong> {this.state.error.message}
        </div>
      );
    }
    return this.props.children;
  }
}
