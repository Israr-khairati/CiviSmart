import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import BrandMark from '../components/BrandMark';

const LegalPage = ({ type = 'privacy' }) => {
  const isPrivacy = type === 'privacy';

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg-page)', color: 'var(--text-primary)' }}>
      <header
        style={{
          height: '64px',
          maxWidth: '880px',
          margin: '0 auto',
          padding: '0 var(--space-6)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Link
          to="/"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            color: 'var(--text-secondary)',
            textDecoration: 'none',
            fontSize: '14px',
            fontWeight: 500,
          }}
        >
          <ArrowLeft size={16} strokeWidth={1.5} />
          <span>Back to CiviSmart</span>
        </Link>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          <BrandMark size={20} />
          <span style={{ fontSize: '15px', fontWeight: 600 }}>CiviSmart</span>
        </div>
      </header>

      <main style={{ maxWidth: '880px', margin: '0 auto', padding: 'var(--space-6) var(--space-6) var(--space-16)' }}>
        <article className="cs-panel" style={{ padding: 'var(--space-8)', display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <div>
            <h1 style={{ fontSize: '28px', fontWeight: 500, letterSpacing: '-0.02em' }}>
              {isPrivacy ? 'Privacy & Data Protection Notice' : 'Terms of Service'}
            </h1>
            <p className="mono" style={{ marginTop: '6px', fontSize: '12px', color: 'var(--text-muted)' }}>
              Effective: November 2026
            </p>
          </div>

          {isPrivacy ? (
            <>
              <section>
                <h2 style={{ fontSize: '17px', fontWeight: 500, marginBottom: '8px' }}>1. Data We Collect</h2>
                <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                  CiviSmart collects your full name, 10-digit mobile number, a keyed cryptographic digest of your
                  12-digit Aadhaar identifier (retaining only the last four digits for display), uploaded street
                  photographs, and complaint location coordinates or addresses strictly for municipal grievance triage.
                </p>
              </section>
              <section>
                <h2 style={{ fontSize: '17px', fontWeight: 500, marginBottom: '8px' }}>2. Third-Party Processing</h2>
                <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                  SMS verification codes are delivered via Twilio. Map geocoding and reverse lookup use OpenStreetMap
                  Nominatim and, when configured by the deployment, Google Maps Places. Uploaded complaint media may be
                  checked by automated verification services solely to detect authenticity and classify department routing.
                </p>
              </section>
              <section>
                <h2 style={{ fontSize: '17px', fontWeight: 500, marginBottom: '8px' }}>3. Security & Access Control</h2>
                <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                  Authentication uses HttpOnly cookies with CSRF protection. Full Aadhaar strings and plaintext passwords are
                  never logged or returned after hashing. Uploaded photographs are restricted to the reporting citizen,
                  authorized officers in the assigned department, and system administrators.
                </p>
              </section>
              <section>
                <h2 style={{ fontSize: '17px', fontWeight: 500, marginBottom: '8px' }}>4. Retention & Account Deletion</h2>
                <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                  You can permanently delete your resident account and uploaded reports at any time from the Profile tab
                  after password confirmation.
                </p>
              </section>
            </>
          ) : (
            <>
              <section>
                <h2 style={{ fontSize: '17px', fontWeight: 500, marginBottom: '8px' }}>1. Scope of Service</h2>
                <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                  CiviSmart is a non-emergency municipal issue reporting portal for road, electricity, sanitation, sewage,
                  and water supply maintenance. For immediate life-safety, fire, or medical emergencies, contact emergency
                  services directly.
                </p>
              </section>
              <section>
                <h2 style={{ fontSize: '17px', fontWeight: 500, marginBottom: '8px' }}>2. Authentic Submissions</h2>
                <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                  Users must submit accurate location details and original field photographs. Automated or deceptive
                  submissions, screenshots, and abusive traffic are prohibited and subject to account suspension.
                </p>
              </section>
              <section>
                <h2 style={{ fontSize: '17px', fontWeight: 500, marginBottom: '8px' }}>3. Account Security</h2>
                <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                  Users are responsible for safeguarding account credentials and promptly updating temporary passwords
                  assigned by municipal administrators.
                </p>
              </section>
            </>
          )}
        </article>
      </main>
    </div>
  );
};

export default LegalPage;
