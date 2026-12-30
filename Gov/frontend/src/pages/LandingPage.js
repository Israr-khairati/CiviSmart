import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Construction, Droplets, Menu, Trash2, Waves, X, Zap } from 'lucide-react';
import '../styles/city.css';
import '../styles/landing.css';
import BrandMark from '../components/BrandMark';
import LanguageSelector from '../components/LanguageSelector';
import ThemeToggle from '../components/ui/ThemeToggle';
import Reveal from '../components/ui/Reveal';
import Hero from '../components/landing/Hero';
import Docket from '../components/landing/Docket';
import Features from '../components/landing/Features';
import Workflow from '../components/landing/Workflow';
import { prefersReducedMotion } from '../utils/motion';

const LandingPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const featuresRef = useRef(null);
  const howItWorksRef = useRef(null);
  const scrollBehavior = () => (prefersReducedMotion() ? 'auto' : 'smooth');

  const scrollToSection = (ref) => {
    setMenuOpen(false);
    ref.current?.scrollIntoView({ behavior: scrollBehavior() });
  };

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 24);
    const handleKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('keydown', handleKey);
    };
  }, []);

  const departments = [
    { name: t('dept_road'), icon: Construction },
    { name: t('dept_electricity'), icon: Zap },
    { name: t('dept_garbage'), icon: Trash2 },
    { name: t('dept_sewage'), icon: Waves },
    { name: t('dept_water'), icon: Droplets },
  ];

  const sectionLinks = (
    <>
      <button type="button" className="lp-nav-link" onClick={() => scrollToSection(featuresRef)}>
        {t('footer_features')}
      </button>
      <button type="button" className="lp-nav-link" onClick={() => scrollToSection(howItWorksRef)}>
        {t('footer_how_it_works')}
      </button>
    </>
  );

  const accountButtons = (
    <>
      <button type="button" className="cs-btn cs-btn-ghost" onClick={() => navigate('/login')}>
        {t('nav_login')}
      </button>
      <button type="button" className="cs-btn cs-btn-brand" onClick={() => navigate('/register')}>
        {t('nav_join')}
      </button>
    </>
  );

  return (
    <div className="lp">
      <header className={`lp-nav ${scrolled || menuOpen ? 'is-scrolled' : 'on-dark'}`}>
        <nav className="lp-nav-inner" aria-label={t('footer_platform')}>
          <a
            href="/"
            className="lp-brand"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: scrollBehavior() });
            }}
          >
            <BrandMark size={32} />
            <span>CiviSmart</span>
          </a>
          <div className="lp-nav-links">{sectionLinks}</div>
          <div className="lp-nav-actions">
            <ThemeToggle />
            <LanguageSelector />
            {accountButtons}
          </div>
          <button
            type="button"
            className="lp-menu-toggle"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          >
            {menuOpen ? <X size={20} strokeWidth={1.8} /> : <Menu size={20} strokeWidth={1.8} />}
          </button>
        </nav>

        {menuOpen && (
          <div className="lp-mobile-menu">
            {sectionLinks}
            <div className="lp-mobile-row">
              <LanguageSelector />
              <ThemeToggle />
            </div>
            <div className="lp-mobile-row is-split">{accountButtons}</div>
          </div>
        )}
      </header>

      <main>
        <Hero />

        <section className="lp-marquee" aria-label={t('trusted_by_title')}>
          <p>{t('trusted_by_title')}</p>
          <div className="lp-marquee-track">
            {[0, 1, 2, 3].map((copy) => (
              <ul key={copy} aria-hidden={copy > 0}>
                {departments.map((dept) => {
                  const Icon = dept.icon;
                  return (
                    <li key={dept.name}>
                      <Icon size={34} strokeWidth={1.6} aria-hidden="true" />
                      <span>{dept.name}</span>
                    </li>
                  );
                })}
              </ul>
            ))}
          </div>
        </section>

        <Docket />

        <section ref={featuresRef} className="lp-section is-tinted">
          <Features />
        </section>

        <section ref={howItWorksRef}>
          <Workflow />
        </section>

        <section className="lp-cta">
          <div className="lp-container">
            <Reveal>
              <h2 className="lp-title">{t('final_cta_title')}</h2>
              <p>{t('final_cta_subtitle')}</p>
              <div className="lp-hero-actions">
                <button type="button" className="cs-btn cs-btn-lg lp-cta-button" onClick={() => navigate('/register')}>
                  <span>{t('final_cta_button')}</span>
                  <ArrowRight size={18} strokeWidth={2} />
                </button>
              </div>
            </Reveal>
          </div>
          <svg className="lp-skyline" viewBox="0 0 1440 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
            <path
              fill="#e98a00"
              d="M0 240V120h70V80h84v60h50V50h96v70h60V90h70v50h90V30h64V10h20v20h24v90h70V76h90v64h56V44h100v84h50V96h84v34h60V60h92v66h70V88h80v152z"
            />
            <path
              fill="#052a30"
              d="M0 240v-70h90v-34h60v44h110v-60h80v40h54v-22h70v52h120v-10h12v-30h20c4-34 30-50 52-52V74h4v24c22 2 48 18 52 52h20v30h12v10h110v-62h76v36h60v-52h96v46h72v-20h80v40h100v-46h70v40h60v68z"
            />
            <path
              className="lp-skyline-lights"
              fill="#ffd378"
              d="M108 152h10v12h-10zM128 152h10v12h-10zM280 136h10v12h-10zM304 136h10v12h-10zM280 160h10v12h-10zM420 176h10v12h-10zM620 164h12v24h-12zM662 164h12v24h-12zM704 164h12v24h-12zM882 146h10v12h-10zM908 146h10v12h-10zM1050 134h10v12h-10zM1076 134h10v12h-10zM1050 158h10v12h-10zM1210 176h10v12h-10zM1366 146h10v12h-10z"
            />
          </svg>
        </section>
      </main>

      <footer className="lp-footer on-dark">
        <div className="lp-container">
          <div className="lp-footer-grid">
            <div className="lp-footer-about">
              <span className="lp-brand">
                <BrandMark size={32} />
                <span>CiviSmart</span>
              </span>
              <p>{t('footer_desc')}</p>
            </div>
            <div className="lp-footer-links">
              <h2>{t('footer_platform')}</h2>
              <button type="button" onClick={() => scrollToSection(howItWorksRef)}>{t('footer_how_it_works')}</button>
              <button type="button" onClick={() => scrollToSection(featuresRef)}>{t('footer_features')}</button>
              <Link to="/privacy">{t('footer_privacy_policy')}</Link>
              <Link to="/terms">{t('footer_terms')}</Link>
            </div>
            <div className="lp-footer-links">
              <h2>{t('footer_support')}</h2>
              <Link to="/login">{t('footer_dashboard')}</Link>
              <Link to="/login">{t('footer_help_center')}</Link>
              <Link to="/login">{t('footer_contact')}</Link>
              <Link to="/register">{t('footer_privacy')}</Link>
            </div>
          </div>
          <p className="lp-footer-legal">{t('footer_copyright')}</p>
        </div>
        <div className="lp-wordmark" aria-hidden="true">CiviSmart</div>
      </footer>
    </div>
  );
};

export default LandingPage;
