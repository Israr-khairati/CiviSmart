import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import ThemeToggle from '../components/ui/ThemeToggle';

const env = import.meta.env;
/** Set these when building the site. The page says so plainly while they are missing. */
const OPERATOR = env.REACT_APP_OPERATOR_NAME || '[name of the municipal body]';
const OFFICER = env.REACT_APP_GRIEVANCE_OFFICER || '[name of the grievance officer]';
const CONTACT = env.REACT_APP_GRIEVANCE_EMAIL || '[contact email address]';

const PRIVACY = [
  [
    'Who is responsible',
    `CiviSmart is run by ${OPERATOR}. For questions, corrections or complaints about your data, contact the grievance officer: ${OFFICER}, ${CONTACT}.`,
  ],
  [
    'Data we collect',
    'Your name, mobile number, the last four digits of your Aadhaar number and a keyed cryptographic digest of the full number. We do not store the full number. For each report: the description, photo, address and map position. We also log sign-ins and important account changes with the internet address used.',
  ],
  [
    'Why we use it',
    'To confirm that one person holds one account, to send reports to the right department, to tell you about progress, and to prevent misuse. We do not sell your data or use it for advertising.',
  ],
  [
    'Photos and automated checks',
    'We remove the location and camera details stored inside photos. Photos and voice recordings may be sent to Google Gemini, an artificial intelligence service, which suggests a department and priority and checks whether a photo looks genuine. A failed check can refuse a photo; you can then send another or describe the problem in words. Officers decide what happens to a report.',
  ],
  [
    'Other companies involved',
    'Twilio delivers verification codes. Map pictures come from OpenStreetMap and CARTO, and fonts from Google, so these companies see your internet address. Address searches and pins go through our server to OpenStreetMap Nominatim or Google Maps. Cloudflare Turnstile may check for automated sign-ups.',
  ],
  [
    'Who can see your reports',
    'You, officers of the responsible department, and administrators. Other signed-in residents see only the type, status and general area of recent reports.',
  ],
  [
    'How long we keep it',
    'Your account and reports stay until you delete them. Verification codes last ten minutes. Voice recordings are deleted as soon as they are written down. Backups and activity records are kept for the periods set by the municipal body.',
  ],
  [
    'Your choices',
    'In your profile you can correct your details, download your data, or delete your account together with your reports and photos. Deleting your account also withdraws your consent.',
  ],
];

const TERMS = [
  [
    'What CiviSmart is for',
    'Reporting problems with roads, electricity, waste, sewage and water supply. It is not for emergencies: if anyone is in danger, call 112.',
  ],
  [
    'Honest reports',
    'Give the real location and use your own photos. Fake reports, screenshots and automated submissions are not allowed and can lead to suspension.',
  ],
  ['Your account', 'Keep your password private and use your own details. Staff must replace the temporary password they are given.'],
  ['What we cannot promise', 'Priorities suggested by software can be wrong, and repair times depend on the responsible department.'],
];

const LegalPage = ({ type = 'privacy' }) => {
  const { t, i18n } = useTranslation();
  const isPrivacy = type === 'privacy';

  return (
    <div lang="en">
      <header className="pg-head on-dark">
        <div className="pg-bar">
          <Link to="/" className="cs-btn cs-btn-secondary">
            <ArrowLeft size={18} strokeWidth={1.8} />
            <span>{t('auth_back_home')}</span>
          </Link>
          <ThemeToggle />
        </div>
        <div className="cs-stagger">
          <h1>{isPrivacy ? 'Privacy & Data Protection Notice' : 'Terms of Service'}</h1>
          <p>Last updated: December 2026</p>
          {i18n.resolvedLanguage !== 'en' && <p>{t('legal_language')}</p>}
        </div>
      </header>

      <main className="pg-body">
        {(isPrivacy ? PRIVACY : TERMS).map(([title, text]) => (
          <section key={title}>
            <h2>{title}</h2>
            <p>{text}</p>
          </section>
        ))}
      </main>
    </div>
  );
};

export default LegalPage;
