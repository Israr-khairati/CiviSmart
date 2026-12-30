import React from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, CheckCheck, HardHat, ShieldCheck } from 'lucide-react';
import CompareSlider from './CompareSlider';
import Reveal from '../ui/Reveal';
import { CategoryLabel, StatusTag } from '../StatusPill';

const Docket = () => {
  const { t } = useTranslation();
  const events = [
    { icon: Camera, title: t('preview_reported'), detail: t('preview_location'), time: '14 Oct, 09:14' },
    { icon: ShieldCheck, title: t('preview_authenticity_label'), detail: t('preview_authenticity_val') },
    { icon: HardHat, title: t('preview_unit_label'), detail: t('preview_unit_val') },
    { icon: CheckCheck, title: t('dashboard_status_resolved'), detail: t('features_resolution_title'), time: '15 Oct, 16:40' },
  ];

  return (
    <section className="lp-section">
      <div className="lp-container lp-docket">
        <Reveal className="lp-docket-media">
          <CompareSlider />
          <p className="lp-caption">{t('docket_sample')}</p>
        </Reveal>

        <div>
          <Reveal>
            <h2 className="lp-title">{t('docket_title')}</h2>
          </Reveal>
          <Reveal delay={90} className="lp-docket-head">
            <div className="lp-docket-tags">
              <span className="mono">CIV-2026-0418</span>
              <CategoryLabel category={t('dept_road')} />
              <StatusTag label={t('preview_priority_high')} tone="High" />
            </div>
            <h3>{t('preview_issue_title')}</h3>
            <p>{t('preview_issue_desc')}</p>
          </Reveal>
          <ol className="lp-timeline">
            {events.map((event, i) => {
              const Icon = event.icon;
              return (
                <Reveal as="li" key={event.title} delay={160 + i * 130}>
                  <span className="lp-timeline-icon"><Icon size={18} strokeWidth={1.9} /></span>
                  <span className="lp-timeline-text">
                    <strong>{event.title}</strong>
                    <span>{event.detail}</span>
                  </span>
                  {event.time && <time className="mono">{event.time}</time>}
                </Reveal>
              );
            })}
          </ol>
          <Reveal delay={700} className="lp-docket-total">
            <span>{t('preview_time_label')}</span>
            <strong className="tabular-nums">31h 26m</strong>
          </Reveal>
        </div>
      </div>
    </section>
  );
};

export default Docket;
