import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import BrandMark from '../components/BrandMark';

const NotFoundPage = () => {
  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--bg-page)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'var(--space-6)',
      }}
    >
      <div className="cs-panel" style={{ maxWidth: '460px', width: '100%', padding: 'var(--space-8)', textAlign: 'center' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginBottom: 'var(--space-5)' }}>
          <BrandMark size={24} />
          <span style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-primary)' }}>CiviSmart</span>
        </div>
        <div className="mono" style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: 'var(--space-2)' }}>
          404
        </div>
        <h1 style={{ fontSize: '24px', fontWeight: 500, color: 'var(--text-primary)' }}>Page not found</h1>
        <p style={{ marginTop: 'var(--space-2)', fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
          The address you requested does not match an active CiviSmart page.
        </p>
        <div style={{ marginTop: 'var(--space-6)', display: 'flex', justifyContent: 'center', gap: 'var(--space-3)' }}>
          <Link to="/" className="cs-btn cs-btn-secondary">
            <ArrowLeft size={16} strokeWidth={1.5} />
            <span>Back to home</span>
          </Link>
          <Link to="/login" className="cs-btn cs-btn-accent">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFoundPage;
