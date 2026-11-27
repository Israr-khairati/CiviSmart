import React from 'react';
import { AlertCircle } from 'lucide-react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(_error, _info) {
    // Kept quiet in production DOM; monitoring integration hooks in here
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            backgroundColor: 'var(--bg-page)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 'var(--space-6)',
          }}
        >
          <div className="cs-panel" style={{ maxWidth: '460px', width: '100%', padding: 'var(--space-8)', textAlign: 'center' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--danger-bg)',
                color: 'var(--danger)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 'var(--space-4)',
              }}
            >
              <AlertCircle size={20} strokeWidth={1.5} />
            </div>
            <h1 style={{ fontSize: '20px', fontWeight: 500, color: 'var(--text-primary)' }}>
              Something went wrong
            </h1>
            <p style={{ marginTop: 'var(--space-2)', fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              The page encountered an unexpected error. Reload or return to the home page.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 'var(--space-3)', marginTop: 'var(--space-6)' }}>
              <button
                type="button"
                className="cs-btn cs-btn-secondary"
                onClick={() => window.location.assign('/')}
              >
                Home
              </button>
              <button
                type="button"
                className="cs-btn cs-btn-accent"
                onClick={() => window.location.reload()}
              >
                Reload page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
