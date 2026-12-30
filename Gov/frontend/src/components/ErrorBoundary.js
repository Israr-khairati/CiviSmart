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
        <main className="nf on-dark">
          <div>
            <AlertCircle size={64} strokeWidth={1.5} color="var(--marigold)" aria-hidden="true" />
            <h1>Something went wrong</h1>
            <p>The page encountered an unexpected error. Reload or return to the home page.</p>
            <div className="nf-actions">
              <button type="button" className="cs-btn cs-btn-lg cs-btn-brand" onClick={() => window.location.reload()}>
                Reload page
              </button>
              <button type="button" className="cs-btn cs-btn-lg cs-btn-secondary" onClick={() => window.location.assign('/')}>
                Home
              </button>
            </div>
          </div>
          <div className="nf-road" aria-hidden="true" />
        </main>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
