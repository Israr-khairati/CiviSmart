import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Camera,
  ShieldCheck,
  Clock,
  CheckCircle2,
  Construction,
  Zap,
  Trash2,
  Droplets,
  Waves,
  MapPin,
  ArrowRight,
  Menu,
  X,
} from 'lucide-react';
import BrandMark from '../components/BrandMark';
import LanguageSelector from '../components/LanguageSelector';
import { StatusTag, CategoryLabel } from '../components/StatusPill';
import heroCivicScene from '../assets/hero-civic-scene.jpg';
import sampleBefore from '../assets/sample-before.jpg';
import sampleAfter from '../assets/sample-after.jpg';

const LandingPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const featuresRef = useRef(null);
  const howItWorksRef = useRef(null);

  const scrollToSection = (ref) => {
    setMobileMenuOpen(false);
    if (ref.current) {
      ref.current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const departments = [
    { name: t('dept_road'), icon: Construction },
    { name: t('dept_electricity'), icon: Zap },
    { name: t('dept_garbage'), icon: Trash2 },
    { name: t('dept_sewage'), icon: Waves },
    { name: t('dept_water'), icon: Droplets },
  ];

  const features = [
    {
      title: t('features_quick_reporting_title'),
      description: t('features_quick_reporting_desc'),
      icon: Camera,
    },
    {
      title: t('features_ai_verification_title'),
      description: t('features_ai_verification_desc'),
      icon: ShieldCheck,
    },
    {
      title: t('features_tracking_title'),
      description: t('features_tracking_desc'),
      icon: Clock,
    },
    {
      title: t('features_resolution_title'),
      description: t('features_resolution_desc'),
      icon: CheckCircle2,
    },
  ];

  const steps = [
    {
      num: '01',
      title: t('step_1_title'),
      desc: t('step_1_desc'),
    },
    {
      num: '02',
      title: t('step_2_title'),
      desc: t('step_2_desc'),
    },
    {
      num: '03',
      title: t('step_3_title'),
      desc: t('step_3_desc'),
    },
  ];

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg-page)', color: 'var(--text-primary)' }}>
      <style>{`
        .lp-nav {
          position: sticky;
          top: 0;
          z-index: 100;
          height: 64px;
          background-color: var(--bg-page);
          border-bottom: 1px solid transparent;
          transition:
            border-color var(--duration-fast) var(--ease-out),
            background-color var(--duration-fast) var(--ease-out);
        }
        .lp-nav.is-scrolled {
          border-bottom-color: var(--border);
          background-color: var(--bg-page);
        }
        .lp-container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 0 var(--space-8);
        }
        .lp-nav-inner {
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: var(--space-6);
        }
        .lp-nav-links {
          display: flex;
          align-items: center;
          gap: var(--space-6);
        }
        .lp-nav-link {
          background: none;
          border: none;
          padding: 4px 0;
          font-size: 14px;
          font-weight: 400;
          color: var(--text-secondary);
          transition: color var(--duration-fast) var(--ease-out);
        }
        .lp-nav-link:hover {
          color: var(--text-primary);
        }
        .lp-nav-actions {
          display: flex;
          align-items: center;
          gap: var(--space-3);
        }
        .lp-mobile-toggle {
          display: none;
          align-items: center;
          justify-content: center;
          width: 36px;
          height: 36px;
          border-radius: var(--radius-md);
          border: 1px solid var(--border-strong);
          background-color: var(--bg-surface);
          color: var(--text-primary);
        }
        .lp-hero {
          position: relative;
          overflow: hidden;
          padding-top: var(--space-24);
          padding-bottom: var(--space-16);
          border-bottom: 1px solid var(--border);
        }
        .lp-hero-art {
          position: absolute;
          top: 0;
          right: 0;
          width: 68%;
          height: 620px;
          pointer-events: none;
          z-index: 0;
        }
        .lp-hero-art img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: right top;
        }
        .lp-hero-art::after {
          content: '';
          position: absolute;
          inset: 0;
          background:
            linear-gradient(to right, var(--bg-page) 0%, rgba(246, 245, 241, 0.94) 24%, rgba(246, 245, 241, 0.25) 58%, transparent 100%),
            linear-gradient(to top, var(--bg-page) 0%, rgba(246, 245, 241, 0.72) 18%, transparent 44%);
        }
        .lp-hero-body {
          position: relative;
          z-index: 1;
        }
        .lp-hero-title {
          font-size: 56px;
          line-height: 1.06;
          font-weight: 500;
          letter-spacing: -0.03em;
          color: var(--text-primary);
          max-width: 600px;
        }
        .lp-hero-subtitle {
          margin-top: var(--space-5);
          font-size: 18px;
          line-height: 1.55;
          font-weight: 400;
          color: var(--text-secondary);
          max-width: 520px;
        }
        .lp-preview-frame {
          margin-top: var(--space-16);
          background-color: var(--bg-surface);
          border: 1px solid var(--border-strong);
          border-radius: var(--radius-xl);
          box-shadow: var(--shadow-lg);
          overflow: hidden;
        }
        .lp-preview-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.05fr) minmax(0, 1.35fr);
        }
        .lp-evidence-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: var(--space-4);
        }
        .lp-dept-strip {
          background-color: var(--bg-surface);
          border-bottom: 1px solid var(--border);
          padding: var(--space-8) 0;
        }
        .lp-dept-list {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--space-8);
        }
        .lp-dept-item {
          display: inline-flex;
          align-items: center;
          gap: var(--space-2);
          font-size: 14px;
          font-weight: 500;
          color: var(--text-secondary);
        }
        .lp-section {
          padding: var(--space-20) 0;
        }
        .lp-section-title {
          font-size: 32px;
          line-height: 1.15;
          font-weight: 500;
          letter-spacing: -0.015em;
          color: var(--text-primary);
        }
        .lp-workflow-panel {
          background-color: var(--bg-dark);
          color: var(--text-inverse);
          border-radius: var(--radius-xl);
          padding: var(--space-16) var(--space-12);
        }
        .lp-steps-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: var(--space-8);
          margin-top: var(--space-12);
        }
        .lp-footer-link {
          background: none;
          border: none;
          padding: 0;
          text-align: left;
          font-size: 14px;
          color: var(--text-secondary);
          transition: color var(--duration-fast) var(--ease-out);
        }
        .lp-footer-link:hover {
          color: var(--text-primary);
        }
        @media (max-width: 960px) {
          .lp-hero-art {
            width: 100%;
            height: 400px;
            opacity: 0.35;
          }
          .lp-hero-art::after {
            background:
              linear-gradient(to bottom, rgba(246, 245, 241, 0.4) 0%, var(--bg-page) 92%);
          }
          .lp-preview-grid {
            grid-template-columns: minmax(0, 1fr);
          }
          .lp-steps-grid {
            grid-template-columns: minmax(0, 1fr);
            gap: var(--space-6);
          }
        }
        @media (max-width: 760px) {
          .lp-container {
            padding: 0 var(--space-4);
          }
          .lp-nav-links,
          .lp-nav-actions {
            display: none;
          }
          .lp-mobile-toggle {
            display: inline-flex;
          }
          .lp-hero {
            padding-top: var(--space-12);
            padding-bottom: var(--space-12);
          }
          .lp-hero-title {
            font-size: 36px;
          }
          .lp-hero-subtitle {
            font-size: 16px;
          }
          .lp-evidence-grid {
            grid-template-columns: minmax(0, 1fr);
          }
          .lp-section {
            padding: var(--space-16) 0;
          }
          .lp-workflow-panel {
            padding: var(--space-8) var(--space-6);
          }
        }
      `}</style>

      {/* Navigation */}
      <nav className={`lp-nav ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="lp-container lp-nav-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-8)' }}>
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '10px',
                textDecoration: 'none',
                color: 'var(--text-primary)',
              }}
            >
              <BrandMark size={24} />
              <span style={{ fontSize: '16px', fontWeight: 600, lineHeight: 1 }}>CiviSmart</span>
            </a>

            <div className="lp-nav-links">
              <button
                type="button"
                className="lp-nav-link"
                onClick={() => scrollToSection(featuresRef)}
              >
                {t('footer_features')}
              </button>
              <button
                type="button"
                className="lp-nav-link"
                onClick={() => scrollToSection(howItWorksRef)}
              >
                {t('footer_how_it_works')}
              </button>
            </div>
          </div>

          <div className="lp-nav-actions">
            <LanguageSelector />
            <button
              type="button"
              className="cs-btn cs-btn-ghost"
              onClick={() => navigate('/login')}
            >
              {t('nav_login')}
            </button>
            <button
              type="button"
              className="cs-btn cs-btn-primary"
              onClick={() => navigate('/register')}
            >
              {t('nav_join')}
            </button>
          </div>

          <button
            type="button"
            className="lp-mobile-toggle"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileMenuOpen ? <X size={16} strokeWidth={1.5} /> : <Menu size={16} strokeWidth={1.5} />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderBottom: '1px solid var(--border-strong)',
              padding: 'var(--space-4)',
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-3)',
            }}
          >
            <button
              type="button"
              className="lp-nav-link"
              style={{ textAlign: 'left', padding: '6px 0' }}
              onClick={() => scrollToSection(featuresRef)}
            >
              {t('footer_features')}
            </button>
            <button
              type="button"
              className="lp-nav-link"
              style={{ textAlign: 'left', padding: '6px 0' }}
              onClick={() => scrollToSection(howItWorksRef)}
            >
              {t('footer_how_it_works')}
            </button>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 'var(--space-2)' }}>
              <LanguageSelector />
              <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                <button
                  type="button"
                  className="cs-btn cs-btn-secondary cs-btn-sm"
                  onClick={() => navigate('/login')}
                >
                  {t('nav_login')}
                </button>
                <button
                  type="button"
                  className="cs-btn cs-btn-primary cs-btn-sm"
                  onClick={() => navigate('/register')}
                >
                  {t('nav_join')}
                </button>
              </div>
            </div>
          </div>
        )}
      </nav>

      {/* Hero with architectural civic scene and grounded docket preview */}
      <section className="lp-hero">
        <div className="lp-hero-art" aria-hidden="true">
          <img
            src={heroCivicScene}
            alt="Daylight architectural street intersection with asphalt roadway, limestone curb, streetlamp, and avenue trees"
            fetchPriority="high"
          />
        </div>

        <div className="lp-container lp-hero-body">
          <div className="cs-enter" style={{ animationDelay: '0ms' }}>
            <h1 className="lp-hero-title">
              {t('hero_title_prefix')}{' '}
              <span style={{ color: 'var(--accent)' }}>{t('hero_title_highlight')}</span>{' '}
              {t('hero_title_suffix')}
            </h1>
          </div>

          <p className="lp-hero-subtitle cs-enter" style={{ animationDelay: '50ms' }}>
            {t('hero_subtitle')}
          </p>

          <div
            className="cs-enter"
            style={{
              marginTop: 'var(--space-8)',
              display: 'flex',
              flexWrap: 'wrap',
              gap: 'var(--space-3)',
              animationDelay: '100ms',
            }}
          >
            <button
              type="button"
              className="cs-btn cs-btn-lg cs-btn-accent"
              onClick={() => navigate('/register')}
            >
              <span>{t('hero_cta_primary')}</span>
              <ArrowRight size={16} strokeWidth={1.5} />
            </button>
            <button
              type="button"
              className="cs-btn cs-btn-lg cs-btn-secondary"
              onClick={() => navigate('/login')}
            >
              {t('hero_cta_secondary')}
            </button>
          </div>

          {/* Grounded product preview rising in lower hero */}
          <div className="lp-preview-frame cs-enter" style={{ animationDelay: '150ms' }}>
            <div
              style={{
                height: '44px',
                padding: '0 var(--space-5)',
                borderBottom: '1px solid var(--border)',
                backgroundColor: 'var(--bg-page)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 'var(--space-3)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', minWidth: 0 }}>
                <span
                  className="mono"
                  style={{
                    fontSize: '12px',
                    color: 'var(--text-primary)',
                    fontWeight: 500,
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  CIV-2026-0418
                </span>
                <span style={{ color: 'var(--border-strong)', flexShrink: 0 }}>|</span>
                <span
                  style={{
                    fontSize: '13px',
                    color: 'var(--text-secondary)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {t('preview_location')}
                </span>
              </div>
              <StatusTag label={t('dashboard_status_resolved')} tone="Resolved" />
            </div>

            <div className="lp-preview-grid">
              {/* Docket ledger specification */}
              <div
                style={{
                  padding: 'var(--space-6)',
                  borderRight: '1px solid var(--border)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 'var(--space-5)',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-3)', flexWrap: 'wrap' }}>
                    <CategoryLabel category={t('dept_road')} />
                    <StatusTag label={t('preview_priority_high')} tone="High" />
                  </div>
                  <h2 style={{ fontSize: '18px', fontWeight: 500, color: 'var(--text-primary)', lineHeight: 1.3 }}>
                    {t('preview_issue_title')}
                  </h2>
                  <p style={{ marginTop: 'var(--space-2)', fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                    {t('preview_issue_desc')}
                  </p>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                    gap: 'var(--space-3)',
                    paddingTop: 'var(--space-4)',
                    borderTop: '1px solid var(--border)',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{t('coordinates')}</div>
                    <div className="mono" style={{ fontSize: '13px', color: 'var(--text-primary)', marginTop: '2px' }}>
                      15.3647, 75.1240
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{t('preview_authenticity_label')}</div>
                    <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--positive)', marginTop: '2px' }}>
                      {t('preview_authenticity_val')}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{t('preview_unit_label')}</div>
                    <div style={{ fontSize: '13px', color: 'var(--text-primary)', marginTop: '2px' }}>
                      {t('preview_unit_val')}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{t('preview_time_label')}</div>
                    <div className="mono" style={{ fontSize: '13px', color: 'var(--text-primary)', marginTop: '2px' }}>
                      31h 26m
                    </div>
                  </div>
                </div>
              </div>

              {/* Real before / after evidence pair */}
              <div style={{ padding: 'var(--space-6)', backgroundColor: 'var(--bg-page)' }}>
                <div className="lp-evidence-grid">
                  <figure
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-lg)',
                      padding: 'var(--space-2)',
                    }}
                  >
                    <img
                      src={sampleBefore}
                      alt="Reported road surface potholes filled with rainwater"
                      style={{
                        width: '100%',
                        height: '164px',
                        objectFit: 'cover',
                        borderRadius: 'var(--radius-md)',
                      }}
                    />
                    <figcaption
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: 'var(--space-2) var(--space-1) var(--space-1)',
                        fontSize: '12px',
                      }}
                    >
                      <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{t('preview_reported')}</span>
                      <span className="mono" style={{ color: 'var(--text-muted)' }}>14 Oct, 09:14</span>
                    </figcaption>
                  </figure>

                  <figure
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-lg)',
                      padding: 'var(--space-2)',
                    }}
                  >
                    <img
                      src={sampleAfter}
                      alt="Resurfaced asphalt road after municipal repair"
                      style={{
                        width: '100%',
                        height: '164px',
                        objectFit: 'cover',
                        borderRadius: 'var(--radius-md)',
                      }}
                    />
                    <figcaption
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: 'var(--space-2) var(--space-1) var(--space-1)',
                        fontSize: '12px',
                      }}
                    >
                      <span style={{ fontWeight: 500, color: 'var(--positive)' }}>{t('dashboard_status_resolved')}</span>
                      <span className="mono" style={{ color: 'var(--text-muted)' }}>15 Oct, 16:40</span>
                    </figcaption>
                  </figure>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Supported municipal departments */}
      <section className="lp-dept-strip">
        <div
          className="lp-container"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 'var(--space-6)',
          }}
        >
          <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            {t('trusted_by_title')}
          </span>
          <div className="lp-dept-list">
            {departments.map((dept) => {
              const Icon = dept.icon;
              return (
                <div key={dept.name} className="lp-dept-item">
                  <Icon size={16} strokeWidth={1.5} style={{ color: 'var(--text-muted)' }} />
                  <span>{dept.name}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section ref={featuresRef} className="lp-section">
        <div className="lp-container">
          <div style={{ maxWidth: '580px', marginBottom: 'var(--space-10)' }}>
            <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--accent)', marginBottom: 'var(--space-2)' }}>
              {t('features_section_header')}
            </div>
            <h2 className="lp-section-title">{t('features_section_title')}</h2>
            <p style={{ marginTop: 'var(--space-3)', fontSize: '16px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              {t('features_section_subtitle')}
            </p>
          </div>

          <div className="cs-grid-2">
            {features.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <div
                  key={index}
                  className="cs-card"
                  style={{
                    padding: 'var(--space-6)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 'var(--space-3)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                    <span
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: 'var(--radius-md)',
                        backgroundColor: 'var(--bg-raised)',
                        border: '1px solid var(--border)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--text-secondary)',
                        flexShrink: 0,
                      }}
                    >
                      <Icon size={16} strokeWidth={1.5} />
                    </span>
                    <h3 style={{ fontSize: '17px', fontWeight: 500, color: 'var(--text-primary)' }}>
                      {feature.title}
                    </h3>
                  </div>
                  <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section ref={howItWorksRef} style={{ padding: '0 0 var(--space-20)' }}>
        <div className="lp-container">
          <div className="lp-workflow-panel">
            <div style={{ maxWidth: '540px' }}>
              <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-inverse-muted)', marginBottom: 'var(--space-2)' }}>
                {t('workflow_label')}
              </div>
              <h2
                style={{
                  fontSize: '32px',
                  lineHeight: 1.15,
                  fontWeight: 500,
                  letterSpacing: '-0.015em',
                  color: 'var(--text-inverse)',
                }}
              >
                {t('how_it_works_title')}
              </h2>
            </div>

            <div className="lp-steps-grid">
              {steps.map((step) => (
                <div
                  key={step.num}
                  style={{
                    paddingTop: 'var(--space-5)',
                    borderTop: '1px solid var(--border-inverse)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 'var(--space-2)',
                  }}
                >
                  <span className="mono" style={{ fontSize: '13px', color: 'var(--text-inverse-muted)' }}>
                    {step.num}
                  </span>
                  <h3 style={{ fontSize: '18px', fontWeight: 500, color: 'var(--text-inverse)' }}>
                    {step.title}
                  </h3>
                  <p style={{ fontSize: '14px', color: 'var(--text-inverse-muted)', lineHeight: 1.6 }}>
                    {step.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section
        style={{
          padding: 'var(--space-16) 0 var(--space-20)',
          borderTop: '1px solid var(--border)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div
          className="lp-container"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 'var(--space-6)',
          }}
        >
          <div style={{ maxWidth: '560px' }}>
            <h2 className="lp-section-title">{t('final_cta_title')}</h2>
            <p style={{ marginTop: 'var(--space-3)', fontSize: '16px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              {t('final_cta_subtitle')}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="cs-btn cs-btn-lg cs-btn-accent"
              onClick={() => navigate('/register')}
            >
              <span>{t('final_cta_button')}</span>
              <ArrowRight size={16} strokeWidth={1.5} />
            </button>
            <button
              type="button"
              className="cs-btn cs-btn-lg cs-btn-secondary"
              onClick={() => navigate('/login')}
            >
              {t('nav_login')}
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer
        style={{
          padding: 'var(--space-12) 0 var(--space-8)',
          borderTop: '1px solid var(--border)',
          backgroundColor: 'var(--bg-page)',
        }}
      >
        <div className="lp-container">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              gap: 'var(--space-10)',
              paddingBottom: 'var(--space-10)',
              borderBottom: '1px solid var(--border)',
            }}
          >
            <div style={{ maxWidth: '340px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <BrandMark size={20} />
                <span style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  CiviSmart
                </span>
              </div>
              <p style={{ marginTop: 'var(--space-3)', fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                {t('footer_desc')}
              </p>
            </div>

            <div style={{ display: 'flex', gap: 'var(--space-16)', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
                  {t('footer_platform')}
                </span>
                <button
                  type="button"
                  className="lp-footer-link"
                  onClick={() => scrollToSection(howItWorksRef)}
                >
                  {t('footer_how_it_works')}
                </button>
                <button
                  type="button"
                  className="lp-footer-link"
                  onClick={() => scrollToSection(featuresRef)}
                >
                  {t('footer_features')}
                </button>
                <button
                  type="button"
                  className="lp-footer-link"
                  onClick={() => navigate('/login')}
                >
                  {t('footer_dashboard')}
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
                  {t('footer_support')}
                </span>
                <button
                  type="button"
                  className="lp-footer-link"
                  onClick={() => navigate('/login')}
                >
                  {t('footer_help_center')}
                </button>
                <button
                  type="button"
                  className="lp-footer-link"
                  onClick={() => navigate('/login')}
                >
                  {t('footer_contact')}
                </button>
                <button
                  type="button"
                  className="lp-footer-link"
                  onClick={() => navigate('/register')}
                >
                  {t('footer_privacy')}
                </button>
              </div>
            </div>
          </div>

          <div
            style={{
              paddingTop: 'var(--space-6)',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 'var(--space-4)',
              fontSize: '13px',
              color: 'var(--text-muted)',
            }}
          >
            <span>{t('footer_copyright')}</span>
            <span className="mono" style={{ fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <MapPin size={14} strokeWidth={1.5} />
              {t('footer_portal_tag')}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
