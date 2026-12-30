import React, { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, MousePointerClick } from 'lucide-react';
import CityScene from './CityScene';
import { FAULTS, FIXED, useCityFaults, WORKING } from './useCityFaults';
import Magnetic from '../ui/Magnetic';
import { StatusTag } from '../StatusPill';
import { useInView } from '../../utils/motion';

const Hero = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const sceneRef = useRef(null);
  const inView = useInView(sceneRef);
  const { stages, focus, dispatchCrew } = useCityFaults(inView);

  const fault = FAULTS[focus];
  const stage = stages[focus];
  const status = stage === FIXED ? 'Resolved' : stage === WORKING ? 'In Progress' : 'Pending';
  const statusLabel = {
    Pending: t('dashboard_status_pending'),
    'In Progress': t('dashboard_status_inprogress'),
    Resolved: t('dashboard_status_resolved'),
  }[status];

  return (
    <section className="lp-hero on-dark">
      <div className="lp-hero-grid">
        <div className="lp-hero-copy">
          <h1 className="lp-hero-title">
            <span className="lp-line"><span>{t('hero_title_prefix')}</span></span>{' '}
            <span className="lp-line">
              <span>
                <span className="lp-painted">{t('hero_title_highlight')}</span>{' '}
                {t('hero_title_suffix')}
              </span>
            </span>
          </h1>
          <p className="lp-hero-subtitle cs-enter" style={{ animationDelay: '320ms' }}>
            {t('hero_subtitle')}
          </p>
          <div className="lp-hero-actions cs-enter" style={{ animationDelay: '420ms' }}>
            <Magnetic>
              <button type="button" className="cs-btn cs-btn-lg cs-btn-brand" onClick={() => navigate('/register')}>
                <span>{t('hero_cta_primary')}</span>
                <ArrowRight size={18} strokeWidth={2} />
              </button>
            </Magnetic>
            <button type="button" className="cs-btn cs-btn-lg cs-btn-secondary" onClick={() => navigate('/login')}>
              {t('hero_cta_secondary')}
            </button>
          </div>
        </div>

        <div ref={sceneRef} className={`lp-hero-scene ${inView ? '' : 'is-paused'}`}>
          <CityScene stages={stages} onSelect={dispatchCrew} label={t('city_label')} />
          <div className="lp-dispatch">
            <div key={fault.id} className="lp-dispatch-text">
              <strong>{t(fault.faultKey)}</strong>
              <span>{t(fault.deptKey)}</span>
            </div>
            <StatusTag label={statusLabel} tone={status} />
          </div>
          <p className="lp-hero-hint">
            <MousePointerClick size={16} strokeWidth={1.8} aria-hidden="true" />
            {t('city_hint')}
          </p>
        </div>
      </div>
    </section>
  );
};

export default Hero;
