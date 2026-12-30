import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import ThemeToggle from '../components/ui/ThemeToggle';

const LegalPage = ({ type = 'privacy' }) => {
  const isPrivacy = type === 'privacy';

  return (
    <div>
      <header className="pg-head on-dark">
        <div className="pg-bar">
        <Link to="/" className="cs-btn cs-btn-secondary">
          <ArrowLeft size={18} strokeWidth={1.8} />
          <span>Back to CiviSmart</span>
        </Link>
        <ThemeToggle />
        </div>
        <div className="cs-stagger">
        <h1>{isPrivacy ? 'Privacy & Data Protection Notice' : 'Terms of Service'}</h1>
        <p>Effective: November 2026</p>
        </div>
      </header>

      <main className="pg-body">
        {isPrivacy ? (
          <>
            <section>
              <h2>Data We Collect</h2>
              <p>
                CiviSmart collects your full name, 10-digit mobile number, a keyed cryptographic digest of your
                12-digit Aadhaar identifier (retaining only the last four digits for display), uploaded street
                photographs, and complaint location coordinates or addresses strictly for municipal grievance triage.
              </p>
            </section>
            <section>
              <h2>Third-Party Processing</h2>
              <p>
                SMS verification codes are delivered via Twilio. Map geocoding and reverse lookup use OpenStreetMap
                Nominatim and, when configured by the deployment, Google Maps Places. Uploaded complaint media may be
                checked by automated verification services solely to detect authenticity and classify department routing.
              </p>
            </section>
            <section>
              <h2>Security & Access Control</h2>
              <p>
                Authentication uses HttpOnly cookies with CSRF protection. Full Aadhaar strings and plaintext passwords are
                never logged or returned after hashing. Uploaded photographs are restricted to the reporting citizen,
                authorized officers in the assigned department, and system administrators.
              </p>
            </section>
            <section>
              <h2>Retention & Account Deletion</h2>
              <p>
                You can permanently delete your resident account and uploaded reports at any time from the Profile tab
                after password confirmation.
              </p>
            </section>
          </>
        ) : (
          <>
            <section>
              <h2>Scope of Service</h2>
              <p>
                CiviSmart is a non-emergency municipal issue reporting portal for road, electricity, sanitation, sewage,
                and water supply maintenance. For immediate life-safety, fire, or medical emergencies, contact emergency
                services directly.
              </p>
            </section>
            <section>
              <h2>Authentic Submissions</h2>
              <p>
                Users must submit accurate location details and original field photographs. Automated or deceptive
                submissions, screenshots, and abusive traffic are prohibited and subject to account suspension.
              </p>
            </section>
            <section>
              <h2>Account Security</h2>
              <p>
                Users are responsible for safeguarding account credentials and promptly updating temporary passwords
                assigned by municipal administrators.
              </p>
            </section>
          </>
        )}
      </main>
    </div>
  );
};

export default LegalPage;
