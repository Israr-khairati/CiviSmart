import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';

const NotFoundPage = () => {
  const { t } = useTranslation();
  return (
  <main className="nf on-dark">
    <div className="cs-stagger">
      <div className="nf-code">404</div>
      <h1>{t('nf_title')}</h1>
      <p>{t('nf_text')}</p>
      <div className="nf-actions">
        <Link to="/" className="cs-btn cs-btn-lg cs-btn-brand">
          <ArrowLeft size={18} strokeWidth={2} />
          <span>{t('nf_home')}</span>
        </Link>
        <Link to="/login" className="cs-btn cs-btn-lg cs-btn-secondary">
          {t('nav_login')}
        </Link>
      </div>
    </div>
    <div className="nf-road" aria-hidden="true" />
    <svg className="nf-cone" viewBox="0 0 92 96" aria-hidden="true">
      <ellipse cx="46" cy="88" rx="44" ry="7" fill="#000" opacity="0.35" />
      <path d="M4 78h84v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" fill="#a63d31" />
      <path d="M39 6h14l20 72H19z" fill="#ef5f4c" />
      <path d="M32.9 28h26.2l5 18H27.9zM23.5 62h45l3.3 12H20.2z" fill="#edf8f6" />
    </svg>
  </main>
  );
};

export default NotFoundPage;
