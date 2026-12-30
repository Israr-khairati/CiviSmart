import React, { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, Check, Construction, Droplets, MapPin, Trash2, Waves, Zap } from 'lucide-react';
import Reveal from '../ui/Reveal';
import { useInView } from '../../utils/motion';
import sampleBefore from '../../assets/sample-before.jpg';
import sampleAfter from '../../assets/sample-after.jpg';

const ROUTE_ICONS = [Construction, Zap, Trash2, Waves, Droplets];
const ROUTE_Y = [26, 73, 120, 167, 214];

const RoutingArt = () => (
  <svg className="art-routing" viewBox="0 0 460 240" aria-hidden="true">
    {ROUTE_Y.map((y, i) => {
      const d = `M100 120C230 120 230 ${y} 372 ${y}`;
      return (
        <g key={y}>
          <path d={d} className="art-wire" />
          <path d={d} className="art-beam" pathLength="1" style={{ animationDelay: `${i * 0.62}s` }} />
        </g>
      );
    })}
    <g>
      <rect x="28" y="78" width="84" height="84" rx="24" fill="var(--marigold)" />
      <Camera x={50} y={100} width={40} height={40} strokeWidth={1.8} color="var(--on-marigold)" />
    </g>
    {ROUTE_ICONS.map((Icon, i) => (
      <g key={ROUTE_Y[i]} className="art-node" style={{ animationDelay: `${i * 0.62}s` }}>
        <rect x="372" y={ROUTE_Y[i] - 20} width="40" height="40" rx="12" />
        <Icon x={382} y={ROUTE_Y[i] - 10} width={20} height={20} strokeWidth={1.9} color="#edf8f6" />
      </g>
    ))}
  </svg>
);

const PinArt = () => (
  <svg className="art-pin" viewBox="0 0 400 230" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <path d="M-20 178 420 74M-20 74 420 214M116-20 74 250M282-20 330 250" className="art-street" />
    <path d="M-20 178 420 74M-20 74 420 214" className="art-street-line" />
    <ellipse className="art-pin-ripple" cx="203" cy="146" rx="42" ry="18" />
    <g className="art-pin-drop">
      <path d="M203 146c-30-34-40-49-40-66a40 40 0 0 1 80 0c0 17-10 32-40 66z" fill="var(--peacock-900)" />
      <MapPin x={185} y={60} width={36} height={36} strokeWidth={1.8} color="var(--marigold)" />
    </g>
  </svg>
);

const TimelineArt = ({ labels }) => (
  <div className="art-timeline" aria-hidden="true">
    {labels.map((label, i) => (
      <div key={label} style={{ '--i': i }}>
        <span><Check size={14} strokeWidth={3} /></span>
        {label}
      </div>
    ))}
  </div>
);

const ProofArt = () => (
  <div className="art-proof" aria-hidden="true">
    <img src={sampleBefore} alt="" loading="lazy" />
    <img src={sampleAfter} alt="" loading="lazy" />
    <span><Check size={30} strokeWidth={3} /></span>
  </div>
);

const Features = () => {
  const { t } = useTranslation();
  const gridRef = useRef(null);
  const inView = useInView(gridRef);
  const statuses = [t('dashboard_status_pending'), t('dashboard_status_inprogress'), t('dashboard_status_resolved')];

  const cards = [
    { key: 'ai_verification', tone: 'peacock on-dark', art: <RoutingArt /> },
    { key: 'quick_reporting', tone: 'marigold', art: <PinArt /> },
    { key: 'tracking', tone: 'plain', art: <TimelineArt labels={statuses} /> },
    { key: 'resolution', tone: 'plain is-wide', art: <ProofArt /> },
  ];

  return (
    <div className="lp-container">
      <Reveal className="lp-intro">
        <h2 className="lp-title">{t('features_section_title')}</h2>
        <p>{t('features_section_subtitle')}</p>
      </Reveal>
      <div ref={gridRef} className={`lp-bento ${inView ? '' : 'is-paused'}`}>
        {cards.map((card, i) => (
          <Reveal key={card.key} delay={(i % 2) * 110} className={`lp-bento-card is-${card.tone}`}>
            <div className="lp-bento-art">{card.art}</div>
            <div className="lp-bento-text">
              <h3>{t(`features_${card.key}_title`)}</h3>
              <p>{t(`features_${card.key}_desc`)}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </div>
  );
};

export default Features;
